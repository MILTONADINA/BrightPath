//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bank_initiate_dto.g.dart';

/// BankInitiateDto
///
/// Properties:
/// * [paymentReference] - Tenant-scoped invoice id to pay
/// * [amount] - Exact decimal major-unit amount (<= balance)
/// * [paymentMethod]
/// * [currency] - Ignored — invoice currency wins
/// * [tenantId] - Ignored — JWT tenant wins
/// * [description]
/// * [metadata] - Ignored — anchor is server-derived
@BuiltValue()
abstract class BankInitiateDto
    implements Built<BankInitiateDto, BankInitiateDtoBuilder> {
  /// Tenant-scoped invoice id to pay
  @BuiltValueField(wireName: r'payment_reference')
  String get paymentReference;

  /// Exact decimal major-unit amount (<= balance)
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'payment_method')
  String get paymentMethod;

  /// Ignored — invoice currency wins
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Ignored — JWT tenant wins
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Ignored — anchor is server-derived
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  BankInitiateDto._();

  factory BankInitiateDto([void updates(BankInitiateDtoBuilder b)]) =
      _$BankInitiateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BankInitiateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BankInitiateDto> get serializer =>
      _$BankInitiateDtoSerializer();
}

class _$BankInitiateDtoSerializer
    implements PrimitiveSerializer<BankInitiateDto> {
  @override
  final Iterable<Type> types = const [BankInitiateDto, _$BankInitiateDto];

  @override
  final String wireName = r'BankInitiateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BankInitiateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'payment_reference';
    yield serializers.serialize(
      object.paymentReference,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payment_method';
    yield serializers.serialize(
      object.paymentMethod,
      specifiedType: const FullType(String),
    );
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    BankInitiateDto object, {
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
    required BankInitiateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'payment_reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentReference = valueDes;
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
        case r'payment_method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentMethod = valueDes;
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BankInitiateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BankInitiateDtoBuilder();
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
