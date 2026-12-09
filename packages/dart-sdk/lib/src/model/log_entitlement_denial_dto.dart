//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'log_entitlement_denial_dto.g.dart';

/// LogEntitlementDenialDto
///
/// Properties:
/// * [featureKey] - Feature key that was denied
/// * [denialReason] - Reason for the denial
/// * [requestedAction] - Action that was requested
/// * [metadata] - Additional metadata
@BuiltValue()
abstract class LogEntitlementDenialDto
    implements Built<LogEntitlementDenialDto, LogEntitlementDenialDtoBuilder> {
  /// Feature key that was denied
  @BuiltValueField(wireName: r'featureKey')
  String get featureKey;

  /// Reason for the denial
  @BuiltValueField(wireName: r'denialReason')
  String get denialReason;

  /// Action that was requested
  @BuiltValueField(wireName: r'requestedAction')
  String? get requestedAction;

  /// Additional metadata
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  LogEntitlementDenialDto._();

  factory LogEntitlementDenialDto([
    void updates(LogEntitlementDenialDtoBuilder b),
  ]) = _$LogEntitlementDenialDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LogEntitlementDenialDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LogEntitlementDenialDto> get serializer =>
      _$LogEntitlementDenialDtoSerializer();
}

class _$LogEntitlementDenialDtoSerializer
    implements PrimitiveSerializer<LogEntitlementDenialDto> {
  @override
  final Iterable<Type> types = const [
    LogEntitlementDenialDto,
    _$LogEntitlementDenialDto,
  ];

  @override
  final String wireName = r'LogEntitlementDenialDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LogEntitlementDenialDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'featureKey';
    yield serializers.serialize(
      object.featureKey,
      specifiedType: const FullType(String),
    );
    yield r'denialReason';
    yield serializers.serialize(
      object.denialReason,
      specifiedType: const FullType(String),
    );
    if (object.requestedAction != null) {
      yield r'requestedAction';
      yield serializers.serialize(
        object.requestedAction,
        specifiedType: const FullType(String),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LogEntitlementDenialDto object, {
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
    required LogEntitlementDenialDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'featureKey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.featureKey = valueDes;
          break;
        case r'denialReason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.denialReason = valueDes;
          break;
        case r'requestedAction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedAction = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LogEntitlementDenialDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LogEntitlementDenialDtoBuilder();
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
