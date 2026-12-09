//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_telemetry_signal_health_state_dto.g.dart';

/// PrivacyTelemetrySignalHealthStateDto
///
/// Properties:
/// * [state]
/// * [lastSeenAt]
/// * [owner]
/// * [runbook]
@BuiltValue()
abstract class PrivacyTelemetrySignalHealthStateDto
    implements
        Built<
          PrivacyTelemetrySignalHealthStateDto,
          PrivacyTelemetrySignalHealthStateDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  PrivacyTelemetrySignalHealthStateDtoStateEnum get state;
  // enum stateEnum {  REPORTING,  MISSING,  };

  @BuiltValueField(wireName: r'lastSeenAt')
  DateTime? get lastSeenAt;

  @BuiltValueField(wireName: r'owner')
  String? get owner;

  @BuiltValueField(wireName: r'runbook')
  String? get runbook;

  PrivacyTelemetrySignalHealthStateDto._();

  factory PrivacyTelemetrySignalHealthStateDto([
    void updates(PrivacyTelemetrySignalHealthStateDtoBuilder b),
  ]) = _$PrivacyTelemetrySignalHealthStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyTelemetrySignalHealthStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyTelemetrySignalHealthStateDto> get serializer =>
      _$PrivacyTelemetrySignalHealthStateDtoSerializer();
}

class _$PrivacyTelemetrySignalHealthStateDtoSerializer
    implements PrimitiveSerializer<PrivacyTelemetrySignalHealthStateDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyTelemetrySignalHealthStateDto,
    _$PrivacyTelemetrySignalHealthStateDto,
  ];

  @override
  final String wireName = r'PrivacyTelemetrySignalHealthStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyTelemetrySignalHealthStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        PrivacyTelemetrySignalHealthStateDtoStateEnum,
      ),
    );
    yield r'lastSeenAt';
    yield object.lastSeenAt == null
        ? null
        : serializers.serialize(
            object.lastSeenAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    if (object.owner != null) {
      yield r'owner';
      yield serializers.serialize(
        object.owner,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.runbook != null) {
      yield r'runbook';
      yield serializers.serialize(
        object.runbook,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyTelemetrySignalHealthStateDto object, {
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
    required PrivacyTelemetrySignalHealthStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyTelemetrySignalHealthStateDtoStateEnum,
                    ),
                  )
                  as PrivacyTelemetrySignalHealthStateDtoStateEnum;
          result.state = valueDes;
          break;
        case r'lastSeenAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastSeenAt = valueDes;
          break;
        case r'owner':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.owner = valueDes;
          break;
        case r'runbook':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.runbook = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyTelemetrySignalHealthStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyTelemetrySignalHealthStateDtoBuilder();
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

class PrivacyTelemetrySignalHealthStateDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REPORTING')
  static const PrivacyTelemetrySignalHealthStateDtoStateEnum REPORTING =
      _$privacyTelemetrySignalHealthStateDtoStateEnum_REPORTING;
  @BuiltValueEnumConst(wireName: r'MISSING')
  static const PrivacyTelemetrySignalHealthStateDtoStateEnum MISSING =
      _$privacyTelemetrySignalHealthStateDtoStateEnum_MISSING;

  static Serializer<PrivacyTelemetrySignalHealthStateDtoStateEnum>
  get serializer => _$privacyTelemetrySignalHealthStateDtoStateEnumSerializer;

  const PrivacyTelemetrySignalHealthStateDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<PrivacyTelemetrySignalHealthStateDtoStateEnum> get values =>
      _$privacyTelemetrySignalHealthStateDtoStateEnumValues;
  static PrivacyTelemetrySignalHealthStateDtoStateEnum valueOf(String name) =>
      _$privacyTelemetrySignalHealthStateDtoStateEnumValueOf(name);
}
