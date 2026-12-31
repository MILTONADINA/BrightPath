//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/enrolment_prerequisite_record_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_prerequisite_record_page_view.g.dart';

/// EnrolmentPrerequisiteRecordPageView
///
/// Properties:
/// * [data]
/// * [pagination]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
/// * [complete] - True when no further page exists
@BuiltValue()
abstract class EnrolmentPrerequisiteRecordPageView
    implements
        Built<EnrolmentPrerequisiteRecordPageView,
            EnrolmentPrerequisiteRecordPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<EnrolmentPrerequisiteRecordView> get data;

  @BuiltValueField(wireName: r'pagination')
  EnrolmentPrerequisiteRecordPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  /// True when no further page exists
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  EnrolmentPrerequisiteRecordPageView._();

  factory EnrolmentPrerequisiteRecordPageView(
          [void updates(EnrolmentPrerequisiteRecordPageViewBuilder b)]) =
      _$EnrolmentPrerequisiteRecordPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentPrerequisiteRecordPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentPrerequisiteRecordPageView> get serializer =>
      _$EnrolmentPrerequisiteRecordPageViewSerializer();
}

class _$EnrolmentPrerequisiteRecordPageViewSerializer
    implements PrimitiveSerializer<EnrolmentPrerequisiteRecordPageView> {
  @override
  final Iterable<Type> types = const [
    EnrolmentPrerequisiteRecordPageView,
    _$EnrolmentPrerequisiteRecordPageView
  ];

  @override
  final String wireName = r'EnrolmentPrerequisiteRecordPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentPrerequisiteRecordPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(EnrolmentPrerequisiteRecordView)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(EnrolmentPrerequisiteRecordPageViewPaginationEnum),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentPrerequisiteRecordPageView object, {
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
    required EnrolmentPrerequisiteRecordPageViewBuilder result,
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
                BuiltList, [FullType(EnrolmentPrerequisiteRecordView)]),
          ) as BuiltList<EnrolmentPrerequisiteRecordView>;
          result.data.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                EnrolmentPrerequisiteRecordPageViewPaginationEnum),
          ) as EnrolmentPrerequisiteRecordPageViewPaginationEnum;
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
        case r'complete':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentPrerequisiteRecordPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentPrerequisiteRecordPageViewBuilder();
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

class EnrolmentPrerequisiteRecordPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EnrolmentPrerequisiteRecordPageViewPaginationEnum LIVE_KEYSET =
      _$enrolmentPrerequisiteRecordPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<EnrolmentPrerequisiteRecordPageViewPaginationEnum>
      get serializer =>
          _$enrolmentPrerequisiteRecordPageViewPaginationEnumSerializer;

  const EnrolmentPrerequisiteRecordPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<EnrolmentPrerequisiteRecordPageViewPaginationEnum>
      get values => _$enrolmentPrerequisiteRecordPageViewPaginationEnumValues;
  static EnrolmentPrerequisiteRecordPageViewPaginationEnum valueOf(
          String name) =>
      _$enrolmentPrerequisiteRecordPageViewPaginationEnumValueOf(name);
}
