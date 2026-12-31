//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/operation_evidence_publication_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'operation_evidence_publication_page.g.dart';

/// OperationEvidencePublicationPage
///
/// Properties:
/// * [data]
/// * [hasMore]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class OperationEvidencePublicationPage
    implements
        Built<OperationEvidencePublicationPage,
            OperationEvidencePublicationPageBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<OperationEvidencePublicationView> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  OperationEvidencePublicationPagePaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  OperationEvidencePublicationPage._();

  factory OperationEvidencePublicationPage(
          [void updates(OperationEvidencePublicationPageBuilder b)]) =
      _$OperationEvidencePublicationPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OperationEvidencePublicationPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OperationEvidencePublicationPage> get serializer =>
      _$OperationEvidencePublicationPageSerializer();
}

class _$OperationEvidencePublicationPageSerializer
    implements PrimitiveSerializer<OperationEvidencePublicationPage> {
  @override
  final Iterable<Type> types = const [
    OperationEvidencePublicationPage,
    _$OperationEvidencePublicationPage
  ];

  @override
  final String wireName = r'OperationEvidencePublicationPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OperationEvidencePublicationPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(OperationEvidencePublicationView)]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(OperationEvidencePublicationPagePaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OperationEvidencePublicationPage object, {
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
    required OperationEvidencePublicationPageBuilder result,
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
                BuiltList, [FullType(OperationEvidencePublicationView)]),
          ) as BuiltList<OperationEvidencePublicationView>;
          result.data.replace(valueDes);
          break;
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(OperationEvidencePublicationPagePaginationEnum),
          ) as OperationEvidencePublicationPagePaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OperationEvidencePublicationPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OperationEvidencePublicationPageBuilder();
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

class OperationEvidencePublicationPagePaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const OperationEvidencePublicationPagePaginationEnum LIVE_KEYSET =
      _$operationEvidencePublicationPagePaginationEnum_LIVE_KEYSET;

  static Serializer<OperationEvidencePublicationPagePaginationEnum>
      get serializer =>
          _$operationEvidencePublicationPagePaginationEnumSerializer;

  const OperationEvidencePublicationPagePaginationEnum._(String name)
      : super(name);

  static BuiltSet<OperationEvidencePublicationPagePaginationEnum> get values =>
      _$operationEvidencePublicationPagePaginationEnumValues;
  static OperationEvidencePublicationPagePaginationEnum valueOf(String name) =>
      _$operationEvidencePublicationPagePaginationEnumValueOf(name);
}
