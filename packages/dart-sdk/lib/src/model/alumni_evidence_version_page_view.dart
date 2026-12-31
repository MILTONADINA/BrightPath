//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_evidence_version_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_evidence_version_page_view.g.dart';

/// AlumniEvidenceVersionPageView
///
/// Properties:
/// * [data]
/// * [pagination]
/// * [nextCursor]
@BuiltValue()
abstract class AlumniEvidenceVersionPageView
    implements
        Built<AlumniEvidenceVersionPageView,
            AlumniEvidenceVersionPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AlumniEvidenceVersionView> get data;

  @BuiltValueField(wireName: r'pagination')
  AlumniEvidenceVersionPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AlumniEvidenceVersionPageView._();

  factory AlumniEvidenceVersionPageView(
          [void updates(AlumniEvidenceVersionPageViewBuilder b)]) =
      _$AlumniEvidenceVersionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEvidenceVersionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEvidenceVersionPageView> get serializer =>
      _$AlumniEvidenceVersionPageViewSerializer();
}

class _$AlumniEvidenceVersionPageViewSerializer
    implements PrimitiveSerializer<AlumniEvidenceVersionPageView> {
  @override
  final Iterable<Type> types = const [
    AlumniEvidenceVersionPageView,
    _$AlumniEvidenceVersionPageView
  ];

  @override
  final String wireName = r'AlumniEvidenceVersionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEvidenceVersionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(AlumniEvidenceVersionView)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(AlumniEvidenceVersionPageViewPaginationEnum),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEvidenceVersionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniEvidenceVersionPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AlumniEvidenceVersionView)]),
          ) as BuiltList<AlumniEvidenceVersionView>;
          result.data.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AlumniEvidenceVersionPageViewPaginationEnum),
          ) as AlumniEvidenceVersionPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEvidenceVersionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEvidenceVersionPageViewBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class AlumniEvidenceVersionPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AlumniEvidenceVersionPageViewPaginationEnum LIVE_KEYSET =
      _$alumniEvidenceVersionPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<AlumniEvidenceVersionPageViewPaginationEnum>
      get serializer => _$alumniEvidenceVersionPageViewPaginationEnumSerializer;

  const AlumniEvidenceVersionPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<AlumniEvidenceVersionPageViewPaginationEnum> get values =>
      _$alumniEvidenceVersionPageViewPaginationEnumValues;
  static AlumniEvidenceVersionPageViewPaginationEnum valueOf(String name) =>
      _$alumniEvidenceVersionPageViewPaginationEnumValueOf(name);
}
