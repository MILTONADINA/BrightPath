//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assess_fine_dto.g.dart';

/// AssessFineDto
///
/// Properties:
/// * [loanId] - Loan the fine is for
/// * [lossId] - Loss fact the fine is for (its loss id)
/// * [amount] - Amount (decimal string)
/// * [currency] - Currency; must equal the policy currency
/// * [intentId] - Client intent ID (FR-003)
@BuiltValue()
abstract class AssessFineDto
    implements Built<AssessFineDto, AssessFineDtoBuilder> {
  /// Loan the fine is for
  @BuiltValueField(wireName: r'loan_id')
  String? get loanId;

  /// Loss fact the fine is for (its loss id)
  @BuiltValueField(wireName: r'loss_id')
  String? get lossId;

  /// Amount (decimal string)
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Currency; must equal the policy currency
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Client intent ID (FR-003)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AssessFineDto._();

  factory AssessFineDto([void updates(AssessFineDtoBuilder b)]) =
      _$AssessFineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessFineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessFineDto> get serializer =>
      _$AssessFineDtoSerializer();
}

class _$AssessFineDtoSerializer implements PrimitiveSerializer<AssessFineDto> {
  @override
  final Iterable<Type> types = const [AssessFineDto, _$AssessFineDto];

  @override
  final String wireName = r'AssessFineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessFineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.loanId != null) {
      yield r'loan_id';
      yield serializers.serialize(
        object.loanId,
        specifiedType: const FullType(String),
      );
    }
    if (object.lossId != null) {
      yield r'loss_id';
      yield serializers.serialize(
        object.lossId,
        specifiedType: const FullType(String),
      );
    }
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
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessFineDto object, {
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
    required AssessFineDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'loan_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.loanId = valueDes;
          break;
        case r'loss_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lossId = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  AssessFineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessFineDtoBuilder();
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
