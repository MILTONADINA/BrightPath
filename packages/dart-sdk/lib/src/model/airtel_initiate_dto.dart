//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'airtel_initiate_dto.g.dart';

/// AirtelInitiateDto
///
/// Properties:
/// * [invoiceId]
/// * [reference]
/// * [phoneNumber]
/// * [amount]
/// * [currency] - Ignored — invoice currency wins
/// * [studentId] - Ignored — derived from the invoice
@BuiltValue()
abstract class AirtelInitiateDto
    implements Built<AirtelInitiateDto, AirtelInitiateDtoBuilder> {
  @BuiltValueField(wireName: r'invoiceId')
  String get invoiceId;

  @BuiltValueField(wireName: r'reference')
  String get reference;

  @BuiltValueField(wireName: r'phoneNumber')
  String get phoneNumber;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Ignored — invoice currency wins
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Ignored — derived from the invoice
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  AirtelInitiateDto._();

  factory AirtelInitiateDto([void updates(AirtelInitiateDtoBuilder b)]) =
      _$AirtelInitiateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AirtelInitiateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AirtelInitiateDto> get serializer =>
      _$AirtelInitiateDtoSerializer();
}

class _$AirtelInitiateDtoSerializer
    implements PrimitiveSerializer<AirtelInitiateDto> {
  @override
  final Iterable<Type> types = const [AirtelInitiateDto, _$AirtelInitiateDto];

  @override
  final String wireName = r'AirtelInitiateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AirtelInitiateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoiceId';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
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
      specifiedType: const FullType(String),
    );
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AirtelInitiateDto object, {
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
    required AirtelInitiateDtoBuilder result,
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
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reference = valueDes;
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AirtelInitiateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AirtelInitiateDtoBuilder();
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
