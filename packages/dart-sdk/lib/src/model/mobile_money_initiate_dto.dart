//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mobile_money_initiate_dto.g.dart';

/// MobileMoneyInitiateDto
///
/// Properties:
/// * [invoiceId]
/// * [phone]
/// * [amount]
/// * [reference] - Ignored legacy client reference; the server creates the provider reference.
@BuiltValue()
abstract class MobileMoneyInitiateDto
    implements Built<MobileMoneyInitiateDto, MobileMoneyInitiateDtoBuilder> {
  @BuiltValueField(wireName: r'invoiceId')
  String get invoiceId;

  @BuiltValueField(wireName: r'phone')
  String get phone;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Ignored legacy client reference; the server creates the provider reference.
  @Deprecated('reference has been deprecated')
  @BuiltValueField(wireName: r'reference')
  String? get reference;

  MobileMoneyInitiateDto._();

  factory MobileMoneyInitiateDto([
    void updates(MobileMoneyInitiateDtoBuilder b),
  ]) = _$MobileMoneyInitiateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MobileMoneyInitiateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MobileMoneyInitiateDto> get serializer =>
      _$MobileMoneyInitiateDtoSerializer();
}

class _$MobileMoneyInitiateDtoSerializer
    implements PrimitiveSerializer<MobileMoneyInitiateDto> {
  @override
  final Iterable<Type> types = const [
    MobileMoneyInitiateDto,
    _$MobileMoneyInitiateDto,
  ];

  @override
  final String wireName = r'MobileMoneyInitiateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MobileMoneyInitiateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoiceId';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'phone';
    yield serializers.serialize(
      object.phone,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    if (object.reference != null) {
      yield r'reference';
      yield serializers.serialize(
        object.reference,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    MobileMoneyInitiateDto object, {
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
    required MobileMoneyInitiateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoiceId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
          break;
        case r'phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phone = valueDes;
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
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MobileMoneyInitiateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MobileMoneyInitiateDtoBuilder();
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
