//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/api_provider_observability_receipt_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_provider_observability_receipt_page_dto.g.dart';

/// ApiProviderObservabilityReceiptPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class ApiProviderObservabilityReceiptPageDto
    implements
        Built<ApiProviderObservabilityReceiptPageDto,
            ApiProviderObservabilityReceiptPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ApiProviderObservabilityReceiptItemDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  ApiProviderObservabilityReceiptPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  ApiProviderObservabilityReceiptPageDto._();

  factory ApiProviderObservabilityReceiptPageDto(
          [void updates(ApiProviderObservabilityReceiptPageDtoBuilder b)]) =
      _$ApiProviderObservabilityReceiptPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiProviderObservabilityReceiptPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiProviderObservabilityReceiptPageDto> get serializer =>
      _$ApiProviderObservabilityReceiptPageDtoSerializer();
}

class _$ApiProviderObservabilityReceiptPageDtoSerializer
    implements PrimitiveSerializer<ApiProviderObservabilityReceiptPageDto> {
  @override
  final Iterable<Type> types = const [
    ApiProviderObservabilityReceiptPageDto,
    _$ApiProviderObservabilityReceiptPageDto
  ];

  @override
  final String wireName = r'ApiProviderObservabilityReceiptPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiProviderObservabilityReceiptPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(ApiProviderObservabilityReceiptItemDto)]),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(ApiProviderObservabilityReceiptPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiProviderObservabilityReceiptPageDto object, {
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
    required ApiProviderObservabilityReceiptPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ApiProviderObservabilityReceiptItemDto)]),
          ) as BuiltList<ApiProviderObservabilityReceiptItemDto>;
          result.items.replace(valueDes);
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
            specifiedType: const FullType(
                ApiProviderObservabilityReceiptPageDtoPaginationEnum),
          ) as ApiProviderObservabilityReceiptPageDtoPaginationEnum;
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
  ApiProviderObservabilityReceiptPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiProviderObservabilityReceiptPageDtoBuilder();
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

class ApiProviderObservabilityReceiptPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ApiProviderObservabilityReceiptPageDtoPaginationEnum
      LIVE_KEYSET =
      _$apiProviderObservabilityReceiptPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ApiProviderObservabilityReceiptPageDtoPaginationEnum>
      get serializer =>
          _$apiProviderObservabilityReceiptPageDtoPaginationEnumSerializer;

  const ApiProviderObservabilityReceiptPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<ApiProviderObservabilityReceiptPageDtoPaginationEnum>
      get values =>
          _$apiProviderObservabilityReceiptPageDtoPaginationEnumValues;
  static ApiProviderObservabilityReceiptPageDtoPaginationEnum valueOf(
          String name) =>
      _$apiProviderObservabilityReceiptPageDtoPaginationEnumValueOf(name);
}
