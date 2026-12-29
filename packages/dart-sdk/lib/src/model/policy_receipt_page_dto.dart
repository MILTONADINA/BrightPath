//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/policy_receipt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'policy_receipt_page_dto.g.dart';

/// PolicyReceiptPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class PolicyReceiptPageDto
    implements Built<PolicyReceiptPageDto, PolicyReceiptPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<PolicyReceiptDto> get data;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  PolicyReceiptPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  PolicyReceiptPageDto._();

  factory PolicyReceiptPageDto([void updates(PolicyReceiptPageDtoBuilder b)]) =
      _$PolicyReceiptPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PolicyReceiptPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PolicyReceiptPageDto> get serializer =>
      _$PolicyReceiptPageDtoSerializer();
}

class _$PolicyReceiptPageDtoSerializer
    implements PrimitiveSerializer<PolicyReceiptPageDto> {
  @override
  final Iterable<Type> types = const [
    PolicyReceiptPageDto,
    _$PolicyReceiptPageDto
  ];

  @override
  final String wireName = r'PolicyReceiptPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PolicyReceiptPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(PolicyReceiptDto)]),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PolicyReceiptPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PolicyReceiptPageDto object, {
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
    required PolicyReceiptPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PolicyReceiptDto)]),
          ) as BuiltList<PolicyReceiptDto>;
          result.data.replace(valueDes);
          break;
        case r'nextCursor':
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
            specifiedType: const FullType(PolicyReceiptPageDtoPaginationEnum),
          ) as PolicyReceiptPageDtoPaginationEnum;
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
  PolicyReceiptPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PolicyReceiptPageDtoBuilder();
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

class PolicyReceiptPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PolicyReceiptPageDtoPaginationEnum LIVE_KEYSET =
      _$policyReceiptPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PolicyReceiptPageDtoPaginationEnum> get serializer =>
      _$policyReceiptPageDtoPaginationEnumSerializer;

  const PolicyReceiptPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PolicyReceiptPageDtoPaginationEnum> get values =>
      _$policyReceiptPageDtoPaginationEnumValues;
  static PolicyReceiptPageDtoPaginationEnum valueOf(String name) =>
      _$policyReceiptPageDtoPaginationEnumValueOf(name);
}
