//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decision_base_versions_dto.g.dart';

/// DecisionBaseVersionsDto
///
/// Properties:
/// * [applicationVersion] - Application version read
/// * [capacityVersionId] - admission_capacity_versions row the decision packet showed
/// * [policyVersionId] - admission_policy_versions row the decision packet showed
@BuiltValue()
abstract class DecisionBaseVersionsDto
    implements Built<DecisionBaseVersionsDto, DecisionBaseVersionsDtoBuilder> {
  /// Application version read
  @BuiltValueField(wireName: r'application_version')
  num get applicationVersion;

  /// admission_capacity_versions row the decision packet showed
  @BuiltValueField(wireName: r'capacity_version_id')
  String get capacityVersionId;

  /// admission_policy_versions row the decision packet showed
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  DecisionBaseVersionsDto._();

  factory DecisionBaseVersionsDto([
    void updates(DecisionBaseVersionsDtoBuilder b),
  ]) = _$DecisionBaseVersionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecisionBaseVersionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecisionBaseVersionsDto> get serializer =>
      _$DecisionBaseVersionsDtoSerializer();
}

class _$DecisionBaseVersionsDtoSerializer
    implements PrimitiveSerializer<DecisionBaseVersionsDto> {
  @override
  final Iterable<Type> types = const [
    DecisionBaseVersionsDto,
    _$DecisionBaseVersionsDto,
  ];

  @override
  final String wireName = r'DecisionBaseVersionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecisionBaseVersionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'application_version';
    yield serializers.serialize(
      object.applicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'capacity_version_id';
    yield serializers.serialize(
      object.capacityVersionId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DecisionBaseVersionsDto object, {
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
    required DecisionBaseVersionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'application_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.applicationVersion = valueDes;
          break;
        case r'capacity_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capacityVersionId = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DecisionBaseVersionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecisionBaseVersionsDtoBuilder();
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
