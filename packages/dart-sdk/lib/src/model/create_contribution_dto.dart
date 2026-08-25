//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_contribution_dto.g.dart';

/// CreateContributionDto
///
/// Properties:
/// * [contributionType] - Contribution type
/// * [description] - Description of the contribution
/// * [amount] - Exact decimal amount
/// * [contributionDate] - Date of contribution
/// * [currency] - Currency code
/// * [purpose] - Purpose of contribution
/// * [paymentMethod] - Payment method
@BuiltValue()
abstract class CreateContributionDto
    implements Built<CreateContributionDto, CreateContributionDtoBuilder> {
  /// Contribution type
  @BuiltValueField(wireName: r'contribution_type')
  String get contributionType;

  /// Description of the contribution
  @BuiltValueField(wireName: r'description')
  String get description;

  /// Exact decimal amount
  @BuiltValueField(wireName: r'amount')
  String? get amount;

  /// Date of contribution
  @BuiltValueField(wireName: r'contribution_date')
  String? get contributionDate;

  /// Currency code
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Purpose of contribution
  @BuiltValueField(wireName: r'purpose')
  String? get purpose;

  /// Payment method
  @BuiltValueField(wireName: r'payment_method')
  String? get paymentMethod;

  CreateContributionDto._();

  factory CreateContributionDto([
    void updates(CreateContributionDtoBuilder b),
  ]) = _$CreateContributionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateContributionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateContributionDto> get serializer =>
      _$CreateContributionDtoSerializer();
}

class _$CreateContributionDtoSerializer
    implements PrimitiveSerializer<CreateContributionDto> {
  @override
  final Iterable<Type> types = const [
    CreateContributionDto,
    _$CreateContributionDto,
  ];

  @override
  final String wireName = r'CreateContributionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateContributionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'contribution_type';
    yield serializers.serialize(
      object.contributionType,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    if (object.amount != null) {
      yield r'amount';
      yield serializers.serialize(
        object.amount,
        specifiedType: const FullType(String),
      );
    }
    if (object.contributionDate != null) {
      yield r'contribution_date';
      yield serializers.serialize(
        object.contributionDate,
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
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(String),
      );
    }
    if (object.paymentMethod != null) {
      yield r'payment_method';
      yield serializers.serialize(
        object.paymentMethod,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateContributionDto object, {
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
    required CreateContributionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'contribution_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contributionType = valueDes;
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
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'contribution_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contributionDate = valueDes;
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateContributionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateContributionDtoBuilder();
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
