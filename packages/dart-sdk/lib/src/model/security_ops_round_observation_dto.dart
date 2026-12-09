//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_ops_round_observation_dto.g.dart';

/// SecurityOpsRoundObservationDto
///
/// Properties:
/// * [id] - Client id; the intent_id
/// * [checkpoint] - Coarse checkpoint label
/// * [capturedAt] - Device-captured time (ISO 8601)
/// * [locationPresent] - Whether a location fix was present
/// * [status]
@BuiltValue()
abstract class SecurityOpsRoundObservationDto
    implements
        Built<
          SecurityOpsRoundObservationDto,
          SecurityOpsRoundObservationDtoBuilder
        > {
  /// Client id; the intent_id
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Coarse checkpoint label
  @BuiltValueField(wireName: r'checkpoint')
  String get checkpoint;

  /// Device-captured time (ISO 8601)
  @BuiltValueField(wireName: r'captured_at')
  String get capturedAt;

  /// Whether a location fix was present
  @BuiltValueField(wireName: r'location_present')
  bool get locationPresent;

  @BuiltValueField(wireName: r'status')
  SecurityOpsRoundObservationDtoStatusEnum? get status;
  // enum statusEnum {  clear,  issue,  };

  SecurityOpsRoundObservationDto._();

  factory SecurityOpsRoundObservationDto([
    void updates(SecurityOpsRoundObservationDtoBuilder b),
  ]) = _$SecurityOpsRoundObservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityOpsRoundObservationDtoBuilder b) =>
      b..status = SecurityOpsRoundObservationDtoStatusEnum.valueOf('clear');

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityOpsRoundObservationDto> get serializer =>
      _$SecurityOpsRoundObservationDtoSerializer();
}

class _$SecurityOpsRoundObservationDtoSerializer
    implements PrimitiveSerializer<SecurityOpsRoundObservationDto> {
  @override
  final Iterable<Type> types = const [
    SecurityOpsRoundObservationDto,
    _$SecurityOpsRoundObservationDto,
  ];

  @override
  final String wireName = r'SecurityOpsRoundObservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityOpsRoundObservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'checkpoint';
    yield serializers.serialize(
      object.checkpoint,
      specifiedType: const FullType(String),
    );
    yield r'captured_at';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(String),
    );
    yield r'location_present';
    yield serializers.serialize(
      object.locationPresent,
      specifiedType: const FullType(bool),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(SecurityOpsRoundObservationDtoStatusEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityOpsRoundObservationDto object, {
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
    required SecurityOpsRoundObservationDtoBuilder result,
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
        case r'checkpoint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checkpoint = valueDes;
          break;
        case r'captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capturedAt = valueDes;
          break;
        case r'location_present':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.locationPresent = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityOpsRoundObservationDtoStatusEnum,
                    ),
                  )
                  as SecurityOpsRoundObservationDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityOpsRoundObservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityOpsRoundObservationDtoBuilder();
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

class SecurityOpsRoundObservationDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clear')
  static const SecurityOpsRoundObservationDtoStatusEnum clear =
      _$securityOpsRoundObservationDtoStatusEnum_clear;
  @BuiltValueEnumConst(wireName: r'issue')
  static const SecurityOpsRoundObservationDtoStatusEnum issue =
      _$securityOpsRoundObservationDtoStatusEnum_issue;

  static Serializer<SecurityOpsRoundObservationDtoStatusEnum> get serializer =>
      _$securityOpsRoundObservationDtoStatusEnumSerializer;

  const SecurityOpsRoundObservationDtoStatusEnum._(String name) : super(name);

  static BuiltSet<SecurityOpsRoundObservationDtoStatusEnum> get values =>
      _$securityOpsRoundObservationDtoStatusEnumValues;
  static SecurityOpsRoundObservationDtoStatusEnum valueOf(String name) =>
      _$securityOpsRoundObservationDtoStatusEnumValueOf(name);
}
