//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'mpesa_initiate_dto.g.dart';

/// MpesaInitiateDto
///
/// Properties:
/// * [invoiceId]
/// * [phoneNumber]
/// * [amount]
@BuiltValue()
abstract class MpesaInitiateDto
    implements Built<MpesaInitiateDto, MpesaInitiateDtoBuilder> {
  @BuiltValueField(wireName: r'invoiceId')
  String get invoiceId;

  @BuiltValueField(wireName: r'phoneNumber')
  String get phoneNumber;

  @BuiltValueField(wireName: r'amount')
  num get amount;

  MpesaInitiateDto._();

  factory MpesaInitiateDto([void updates(MpesaInitiateDtoBuilder b)]) =
      _$MpesaInitiateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MpesaInitiateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MpesaInitiateDto> get serializer =>
      _$MpesaInitiateDtoSerializer();
}

class _$MpesaInitiateDtoSerializer
    implements PrimitiveSerializer<MpesaInitiateDto> {
  @override
  final Iterable<Type> types = const [MpesaInitiateDto, _$MpesaInitiateDto];

  @override
  final String wireName = r'MpesaInitiateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MpesaInitiateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoiceId';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'phoneNumber';
    yield serializers.serialize(
      object.phoneNumber,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MpesaInitiateDto object, {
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
    required MpesaInitiateDtoBuilder result,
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
        case r'phoneNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.phoneNumber = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.amount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MpesaInitiateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MpesaInitiateDtoBuilder();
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
