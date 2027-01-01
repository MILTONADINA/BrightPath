//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'supplier_change_dto.g.dart';

/// SupplierChangeDto
///
/// Properties:
/// * [intentId]
/// * [reason]
/// * [action]
/// * [supplierId]
/// * [revision]
/// * [name]
/// * [taxId]
/// * [paymentTerms]
@BuiltValue()
abstract class SupplierChangeDto
    implements Built<SupplierChangeDto, SupplierChangeDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'action')
  SupplierChangeDtoActionEnum get action;
  // enum actionEnum {  CREATE,  CORRECT,  APPROVE,  END,  };

  @BuiltValueField(wireName: r'supplier_id')
  String? get supplierId;

  @BuiltValueField(wireName: r'revision')
  num? get revision;

  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'tax_id')
  String? get taxId;

  @BuiltValueField(wireName: r'payment_terms')
  String? get paymentTerms;

  SupplierChangeDto._();

  factory SupplierChangeDto([void updates(SupplierChangeDtoBuilder b)]) =
      _$SupplierChangeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupplierChangeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupplierChangeDto> get serializer =>
      _$SupplierChangeDtoSerializer();
}

class _$SupplierChangeDtoSerializer
    implements PrimitiveSerializer<SupplierChangeDto> {
  @override
  final Iterable<Type> types = const [SupplierChangeDto, _$SupplierChangeDto];

  @override
  final String wireName = r'SupplierChangeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupplierChangeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(SupplierChangeDtoActionEnum),
    );
    if (object.supplierId != null) {
      yield r'supplier_id';
      yield serializers.serialize(
        object.supplierId,
        specifiedType: const FullType(String),
      );
    }
    if (object.revision != null) {
      yield r'revision';
      yield serializers.serialize(
        object.revision,
        specifiedType: const FullType(num),
      );
    }
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.taxId != null) {
      yield r'tax_id';
      yield serializers.serialize(
        object.taxId,
        specifiedType: const FullType(String),
      );
    }
    if (object.paymentTerms != null) {
      yield r'payment_terms';
      yield serializers.serialize(
        object.paymentTerms,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SupplierChangeDto object, {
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
    required SupplierChangeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SupplierChangeDtoActionEnum),
          ) as SupplierChangeDtoActionEnum;
          result.action = valueDes;
          break;
        case r'supplier_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supplierId = valueDes;
          break;
        case r'revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.revision = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'tax_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.taxId = valueDes;
          break;
        case r'payment_terms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.paymentTerms = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupplierChangeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupplierChangeDtoBuilder();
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

class SupplierChangeDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CREATE')
  static const SupplierChangeDtoActionEnum CREATE =
      _$supplierChangeDtoActionEnum_CREATE;
  @BuiltValueEnumConst(wireName: r'CORRECT')
  static const SupplierChangeDtoActionEnum CORRECT =
      _$supplierChangeDtoActionEnum_CORRECT;
  @BuiltValueEnumConst(wireName: r'APPROVE')
  static const SupplierChangeDtoActionEnum APPROVE =
      _$supplierChangeDtoActionEnum_APPROVE;
  @BuiltValueEnumConst(wireName: r'END')
  static const SupplierChangeDtoActionEnum END =
      _$supplierChangeDtoActionEnum_END;

  static Serializer<SupplierChangeDtoActionEnum> get serializer =>
      _$supplierChangeDtoActionEnumSerializer;

  const SupplierChangeDtoActionEnum._(String name) : super(name);

  static BuiltSet<SupplierChangeDtoActionEnum> get values =>
      _$supplierChangeDtoActionEnumValues;
  static SupplierChangeDtoActionEnum valueOf(String name) =>
      _$supplierChangeDtoActionEnumValueOf(name);
}
