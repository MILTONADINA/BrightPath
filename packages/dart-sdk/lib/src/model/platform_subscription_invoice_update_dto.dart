//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_subscription_invoice_update_dto.g.dart';

/// PlatformSubscriptionInvoiceUpdateDto
///
/// Properties:
/// * [status] - Operator-owned state only. Paid is derived from a recorded payment; overdue is derived from the tenant-local due day.
/// * [dueDate] - Due calendar day (YYYY-MM-DD)
@BuiltValue()
abstract class PlatformSubscriptionInvoiceUpdateDto
    implements
        Built<
          PlatformSubscriptionInvoiceUpdateDto,
          PlatformSubscriptionInvoiceUpdateDtoBuilder
        > {
  /// Operator-owned state only. Paid is derived from a recorded payment; overdue is derived from the tenant-local due day.
  @BuiltValueField(wireName: r'status')
  PlatformSubscriptionInvoiceUpdateDtoStatusEnum? get status;
  // enum statusEnum {  pending,  cancelled,  };

  /// Due calendar day (YYYY-MM-DD)
  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  PlatformSubscriptionInvoiceUpdateDto._();

  factory PlatformSubscriptionInvoiceUpdateDto([
    void updates(PlatformSubscriptionInvoiceUpdateDtoBuilder b),
  ]) = _$PlatformSubscriptionInvoiceUpdateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformSubscriptionInvoiceUpdateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformSubscriptionInvoiceUpdateDto> get serializer =>
      _$PlatformSubscriptionInvoiceUpdateDtoSerializer();
}

class _$PlatformSubscriptionInvoiceUpdateDtoSerializer
    implements PrimitiveSerializer<PlatformSubscriptionInvoiceUpdateDto> {
  @override
  final Iterable<Type> types = const [
    PlatformSubscriptionInvoiceUpdateDto,
    _$PlatformSubscriptionInvoiceUpdateDto,
  ];

  @override
  final String wireName = r'PlatformSubscriptionInvoiceUpdateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformSubscriptionInvoiceUpdateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(
          PlatformSubscriptionInvoiceUpdateDtoStatusEnum,
        ),
      );
    }
    if (object.dueDate != null) {
      yield r'due_date';
      yield serializers.serialize(
        object.dueDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformSubscriptionInvoiceUpdateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PlatformSubscriptionInvoiceUpdateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlatformSubscriptionInvoiceUpdateDtoStatusEnum,
                    ),
                  )
                  as PlatformSubscriptionInvoiceUpdateDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformSubscriptionInvoiceUpdateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformSubscriptionInvoiceUpdateDtoBuilder();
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

class PlatformSubscriptionInvoiceUpdateDtoStatusEnum extends EnumClass {
  /// Operator-owned state only. Paid is derived from a recorded payment; overdue is derived from the tenant-local due day.
  @BuiltValueEnumConst(wireName: r'pending')
  static const PlatformSubscriptionInvoiceUpdateDtoStatusEnum pending =
      _$platformSubscriptionInvoiceUpdateDtoStatusEnum_pending;

  /// Operator-owned state only. Paid is derived from a recorded payment; overdue is derived from the tenant-local due day.
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const PlatformSubscriptionInvoiceUpdateDtoStatusEnum cancelled =
      _$platformSubscriptionInvoiceUpdateDtoStatusEnum_cancelled;

  static Serializer<PlatformSubscriptionInvoiceUpdateDtoStatusEnum>
  get serializer => _$platformSubscriptionInvoiceUpdateDtoStatusEnumSerializer;

  const PlatformSubscriptionInvoiceUpdateDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<PlatformSubscriptionInvoiceUpdateDtoStatusEnum> get values =>
      _$platformSubscriptionInvoiceUpdateDtoStatusEnumValues;
  static PlatformSubscriptionInvoiceUpdateDtoStatusEnum valueOf(String name) =>
      _$platformSubscriptionInvoiceUpdateDtoStatusEnumValueOf(name);
}
