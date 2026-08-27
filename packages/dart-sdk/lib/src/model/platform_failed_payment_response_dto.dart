//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_failed_payment_response_dto.g.dart';

/// PlatformFailedPaymentResponseDto
///
/// Properties:
/// * [tenantId]
/// * [tenantName]
/// * [issueType]
/// * [amount] - Exact fixed-decimal money string; never a JSON number
/// * [currency]
/// * [dueDate]
@BuiltValue()
abstract class PlatformFailedPaymentResponseDto
    implements
        Built<
          PlatformFailedPaymentResponseDto,
          PlatformFailedPaymentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'tenant_name')
  String get tenantName;

  @BuiltValueField(wireName: r'issue_type')
  String get issueType;

  /// Exact fixed-decimal money string; never a JSON number
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'due_date')
  DateTime get dueDate;

  PlatformFailedPaymentResponseDto._();

  factory PlatformFailedPaymentResponseDto([
    void updates(PlatformFailedPaymentResponseDtoBuilder b),
  ]) = _$PlatformFailedPaymentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformFailedPaymentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformFailedPaymentResponseDto> get serializer =>
      _$PlatformFailedPaymentResponseDtoSerializer();
}

class _$PlatformFailedPaymentResponseDtoSerializer
    implements PrimitiveSerializer<PlatformFailedPaymentResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformFailedPaymentResponseDto,
    _$PlatformFailedPaymentResponseDto,
  ];

  @override
  final String wireName = r'PlatformFailedPaymentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformFailedPaymentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_name';
    yield serializers.serialize(
      object.tenantName,
      specifiedType: const FullType(String),
    );
    yield r'issue_type';
    yield serializers.serialize(
      object.issueType,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformFailedPaymentResponseDto object, {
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
    required PlatformFailedPaymentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'tenant_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantName = valueDes;
          break;
        case r'issue_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issueType = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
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
  PlatformFailedPaymentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformFailedPaymentResponseDtoBuilder();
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
