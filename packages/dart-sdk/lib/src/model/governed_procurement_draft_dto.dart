//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/governed_order_content_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/governed_supplier_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_procurement_draft_dto.g.dart';

/// GovernedProcurementDraftDto
///
/// Properties:
/// * [organizationId]
/// * [kind]
/// * [eventKind]
/// * [recordId]
/// * [currency] - ISO 4217, purchase orders only
/// * [supplier]
/// * [order]
/// * [intentId]
@BuiltValue()
abstract class GovernedProcurementDraftDto
    implements
        Built<GovernedProcurementDraftDto, GovernedProcurementDraftDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'kind')
  GovernedProcurementDraftDtoKindEnum get kind;
  // enum kindEnum {  SUPPLIER,  PURCHASE_ORDER,  };

  @BuiltValueField(wireName: r'event_kind')
  GovernedProcurementDraftDtoEventKindEnum get eventKind;
  // enum eventKindEnum {  PUBLISH,  WITHDRAW,  };

  @BuiltValueField(wireName: r'record_id')
  String? get recordId;

  /// ISO 4217, purchase orders only
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'supplier')
  GovernedSupplierContentDto? get supplier;

  @BuiltValueField(wireName: r'order')
  GovernedOrderContentDto? get order;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  GovernedProcurementDraftDto._();

  factory GovernedProcurementDraftDto(
          [void updates(GovernedProcurementDraftDtoBuilder b)]) =
      _$GovernedProcurementDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedProcurementDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedProcurementDraftDto> get serializer =>
      _$GovernedProcurementDraftDtoSerializer();
}

class _$GovernedProcurementDraftDtoSerializer
    implements PrimitiveSerializer<GovernedProcurementDraftDto> {
  @override
  final Iterable<Type> types = const [
    GovernedProcurementDraftDto,
    _$GovernedProcurementDraftDto
  ];

  @override
  final String wireName = r'GovernedProcurementDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedProcurementDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(GovernedProcurementDraftDtoKindEnum),
    );
    yield r'event_kind';
    yield serializers.serialize(
      object.eventKind,
      specifiedType: const FullType(GovernedProcurementDraftDtoEventKindEnum),
    );
    if (object.recordId != null) {
      yield r'record_id';
      yield serializers.serialize(
        object.recordId,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.supplier != null) {
      yield r'supplier';
      yield serializers.serialize(
        object.supplier,
        specifiedType: const FullType(GovernedSupplierContentDto),
      );
    }
    if (object.order != null) {
      yield r'order';
      yield serializers.serialize(
        object.order,
        specifiedType: const FullType(GovernedOrderContentDto),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernedProcurementDraftDto object, {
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
    required GovernedProcurementDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GovernedProcurementDraftDtoKindEnum),
          ) as GovernedProcurementDraftDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'event_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(GovernedProcurementDraftDtoEventKindEnum),
          ) as GovernedProcurementDraftDtoEventKindEnum;
          result.eventKind = valueDes;
          break;
        case r'record_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordId = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'supplier':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GovernedSupplierContentDto),
          ) as GovernedSupplierContentDto;
          result.supplier.replace(valueDes);
          break;
        case r'order':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GovernedOrderContentDto),
          ) as GovernedOrderContentDto;
          result.order.replace(valueDes);
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GovernedProcurementDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedProcurementDraftDtoBuilder();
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

class GovernedProcurementDraftDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUPPLIER')
  static const GovernedProcurementDraftDtoKindEnum SUPPLIER =
      _$governedProcurementDraftDtoKindEnum_SUPPLIER;
  @BuiltValueEnumConst(wireName: r'PURCHASE_ORDER')
  static const GovernedProcurementDraftDtoKindEnum PURCHASE_ORDER =
      _$governedProcurementDraftDtoKindEnum_PURCHASE_ORDER;

  static Serializer<GovernedProcurementDraftDtoKindEnum> get serializer =>
      _$governedProcurementDraftDtoKindEnumSerializer;

  const GovernedProcurementDraftDtoKindEnum._(String name) : super(name);

  static BuiltSet<GovernedProcurementDraftDtoKindEnum> get values =>
      _$governedProcurementDraftDtoKindEnumValues;
  static GovernedProcurementDraftDtoKindEnum valueOf(String name) =>
      _$governedProcurementDraftDtoKindEnumValueOf(name);
}

class GovernedProcurementDraftDtoEventKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PUBLISH')
  static const GovernedProcurementDraftDtoEventKindEnum PUBLISH =
      _$governedProcurementDraftDtoEventKindEnum_PUBLISH;
  @BuiltValueEnumConst(wireName: r'WITHDRAW')
  static const GovernedProcurementDraftDtoEventKindEnum WITHDRAW =
      _$governedProcurementDraftDtoEventKindEnum_WITHDRAW;

  static Serializer<GovernedProcurementDraftDtoEventKindEnum> get serializer =>
      _$governedProcurementDraftDtoEventKindEnumSerializer;

  const GovernedProcurementDraftDtoEventKindEnum._(String name) : super(name);

  static BuiltSet<GovernedProcurementDraftDtoEventKindEnum> get values =>
      _$governedProcurementDraftDtoEventKindEnumValues;
  static GovernedProcurementDraftDtoEventKindEnum valueOf(String name) =>
      _$governedProcurementDraftDtoEventKindEnumValueOf(name);
}
