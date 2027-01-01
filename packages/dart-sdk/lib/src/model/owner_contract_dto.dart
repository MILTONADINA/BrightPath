//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/school_contract_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_contract_dto.g.dart';

/// OwnerContractDto
///
/// Properties:
/// * [contract]
/// * [pagination]
@BuiltValue()
abstract class OwnerContractDto
    implements Built<OwnerContractDto, OwnerContractDtoBuilder> {
  @BuiltValueField(wireName: r'contract')
  SchoolContractDto? get contract;

  @BuiltValueField(wireName: r'pagination')
  OwnerContractDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  OwnerContractDto._();

  factory OwnerContractDto([void updates(OwnerContractDtoBuilder b)]) =
      _$OwnerContractDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerContractDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerContractDto> get serializer =>
      _$OwnerContractDtoSerializer();
}

class _$OwnerContractDtoSerializer
    implements PrimitiveSerializer<OwnerContractDto> {
  @override
  final Iterable<Type> types = const [OwnerContractDto, _$OwnerContractDto];

  @override
  final String wireName = r'OwnerContractDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerContractDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'contract';
    yield object.contract == null
        ? null
        : serializers.serialize(
            object.contract,
            specifiedType: const FullType.nullable(SchoolContractDto),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(OwnerContractDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnerContractDto object, {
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
    required OwnerContractDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'contract':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(SchoolContractDto),
          ) as SchoolContractDto?;
          if (valueDes == null) continue;
          result.contract.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(OwnerContractDtoPaginationEnum),
          ) as OwnerContractDtoPaginationEnum;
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
  OwnerContractDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerContractDtoBuilder();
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

class OwnerContractDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const OwnerContractDtoPaginationEnum LIVE_KEYSET =
      _$ownerContractDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<OwnerContractDtoPaginationEnum> get serializer =>
      _$ownerContractDtoPaginationEnumSerializer;

  const OwnerContractDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<OwnerContractDtoPaginationEnum> get values =>
      _$ownerContractDtoPaginationEnumValues;
  static OwnerContractDtoPaginationEnum valueOf(String name) =>
      _$ownerContractDtoPaginationEnumValueOf(name);
}
