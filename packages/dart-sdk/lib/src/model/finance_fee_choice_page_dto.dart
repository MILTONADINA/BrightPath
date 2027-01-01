//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_fee_choice_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_fee_choice_page_dto.g.dart';

/// FinanceFeeChoicePageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
/// * [complete]
@BuiltValue()
abstract class FinanceFeeChoicePageDto
    implements Built<FinanceFeeChoicePageDto, FinanceFeeChoicePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  FinanceFeeChoicePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<FinanceFeeChoiceDto> get data;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  FinanceFeeChoicePageDto._();

  factory FinanceFeeChoicePageDto(
          [void updates(FinanceFeeChoicePageDtoBuilder b)]) =
      _$FinanceFeeChoicePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceFeeChoicePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceFeeChoicePageDto> get serializer =>
      _$FinanceFeeChoicePageDtoSerializer();
}

class _$FinanceFeeChoicePageDtoSerializer
    implements PrimitiveSerializer<FinanceFeeChoicePageDto> {
  @override
  final Iterable<Type> types = const [
    FinanceFeeChoicePageDto,
    _$FinanceFeeChoicePageDto
  ];

  @override
  final String wireName = r'FinanceFeeChoicePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceFeeChoicePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(FinanceFeeChoicePageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(FinanceFeeChoiceDto)]),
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
    FinanceFeeChoicePageDto object, {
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
    required FinanceFeeChoicePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(FinanceFeeChoicePageDtoPaginationEnum),
          ) as FinanceFeeChoicePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(FinanceFeeChoiceDto)]),
          ) as BuiltList<FinanceFeeChoiceDto>;
          result.data.replace(valueDes);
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
  FinanceFeeChoicePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceFeeChoicePageDtoBuilder();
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

class FinanceFeeChoicePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const FinanceFeeChoicePageDtoPaginationEnum LIVE_KEYSET =
      _$financeFeeChoicePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<FinanceFeeChoicePageDtoPaginationEnum> get serializer =>
      _$financeFeeChoicePageDtoPaginationEnumSerializer;

  const FinanceFeeChoicePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<FinanceFeeChoicePageDtoPaginationEnum> get values =>
      _$financeFeeChoicePageDtoPaginationEnumValues;
  static FinanceFeeChoicePageDtoPaginationEnum valueOf(String name) =>
      _$financeFeeChoicePageDtoPaginationEnumValueOf(name);
}
