//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'accept_contribution_dto.g.dart';

/// AcceptContributionDto
///
/// Properties:
/// * [relationshipVersionId] - Current principal-to-alumnus relationship version
/// * [intentId] - Client intent identifier for idempotent replay
/// * [expectedVersion] - Acceptance version the caller last saw (0 before the first)
@BuiltValue()
abstract class AcceptContributionDto
    implements Built<AcceptContributionDto, AcceptContributionDtoBuilder> {
  /// Current principal-to-alumnus relationship version
  @BuiltValueField(wireName: r'relationship_version_id')
  String get relationshipVersionId;

  /// Client intent identifier for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Acceptance version the caller last saw (0 before the first)
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  AcceptContributionDto._();

  factory AcceptContributionDto([
    void updates(AcceptContributionDtoBuilder b),
  ]) = _$AcceptContributionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcceptContributionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcceptContributionDto> get serializer =>
      _$AcceptContributionDtoSerializer();
}

class _$AcceptContributionDtoSerializer
    implements PrimitiveSerializer<AcceptContributionDto> {
  @override
  final Iterable<Type> types = const [
    AcceptContributionDto,
    _$AcceptContributionDto,
  ];

  @override
  final String wireName = r'AcceptContributionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcceptContributionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'relationship_version_id';
    yield serializers.serialize(
      object.relationshipVersionId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AcceptContributionDto object, {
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
    required AcceptContributionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'relationship_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.relationshipVersionId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcceptContributionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcceptContributionDtoBuilder();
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
