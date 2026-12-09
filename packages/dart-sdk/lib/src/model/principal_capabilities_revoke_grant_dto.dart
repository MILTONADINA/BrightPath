//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_revoke_grant_dto.g.dart';

/// PrincipalCapabilitiesRevokeGrantDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion] - Version the caller last read (compare-and-set)
/// * [reason]
/// * [effectiveAt] - Boundary; omitted or past means now
@BuiltValue()
abstract class PrincipalCapabilitiesRevokeGrantDto
    implements
        Built<
          PrincipalCapabilitiesRevokeGrantDto,
          PrincipalCapabilitiesRevokeGrantDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Boundary; omitted or past means now
  @BuiltValueField(wireName: r'effective_at')
  DateTime? get effectiveAt;

  PrincipalCapabilitiesRevokeGrantDto._();

  factory PrincipalCapabilitiesRevokeGrantDto([
    void updates(PrincipalCapabilitiesRevokeGrantDtoBuilder b),
  ]) = _$PrincipalCapabilitiesRevokeGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesRevokeGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesRevokeGrantDto> get serializer =>
      _$PrincipalCapabilitiesRevokeGrantDtoSerializer();
}

class _$PrincipalCapabilitiesRevokeGrantDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesRevokeGrantDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesRevokeGrantDto,
    _$PrincipalCapabilitiesRevokeGrantDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesRevokeGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesRevokeGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectiveAt != null) {
      yield r'effective_at';
      yield serializers.serialize(
        object.effectiveAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesRevokeGrantDto object, {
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
    required PrincipalCapabilitiesRevokeGrantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCapabilitiesRevokeGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesRevokeGrantDtoBuilder();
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
