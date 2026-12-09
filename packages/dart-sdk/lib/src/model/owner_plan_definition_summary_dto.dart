//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_plan_definition_summary_dto.g.dart';

/// OwnerPlanDefinitionSummaryDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [monthlyPrice] - Exact decimal monthly price, serialized as a string
/// * [yearlyPrice] - Exact decimal yearly price, serialized as a string
@BuiltValue()
abstract class OwnerPlanDefinitionSummaryDto
    implements
        Built<
          OwnerPlanDefinitionSummaryDto,
          OwnerPlanDefinitionSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Exact decimal monthly price, serialized as a string
  @BuiltValueField(wireName: r'monthly_price')
  String get monthlyPrice;

  /// Exact decimal yearly price, serialized as a string
  @BuiltValueField(wireName: r'yearly_price')
  String get yearlyPrice;

  OwnerPlanDefinitionSummaryDto._();

  factory OwnerPlanDefinitionSummaryDto([
    void updates(OwnerPlanDefinitionSummaryDtoBuilder b),
  ]) = _$OwnerPlanDefinitionSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnerPlanDefinitionSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerPlanDefinitionSummaryDto> get serializer =>
      _$OwnerPlanDefinitionSummaryDtoSerializer();
}

class _$OwnerPlanDefinitionSummaryDtoSerializer
    implements PrimitiveSerializer<OwnerPlanDefinitionSummaryDto> {
  @override
  final Iterable<Type> types = const [
    OwnerPlanDefinitionSummaryDto,
    _$OwnerPlanDefinitionSummaryDto,
  ];

  @override
  final String wireName = r'OwnerPlanDefinitionSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerPlanDefinitionSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'monthly_price';
    yield serializers.serialize(
      object.monthlyPrice,
      specifiedType: const FullType(String),
    );
    yield r'yearly_price';
    yield serializers.serialize(
      object.yearlyPrice,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnerPlanDefinitionSummaryDto object, {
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
    required OwnerPlanDefinitionSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'monthly_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.monthlyPrice = valueDes;
          break;
        case r'yearly_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.yearlyPrice = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnerPlanDefinitionSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerPlanDefinitionSummaryDtoBuilder();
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
