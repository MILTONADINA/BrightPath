//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_feedback_grant_choice_dto.g.dart';

/// AlumniFeedbackGrantChoiceDto
///
/// Properties:
/// * [intentId] - Replay key; the same request applies once
/// * [reason]
/// * [evidenceRef]
/// * [provenance]
/// * [expectedVersion] - Latest version seen (0: none)
/// * [organizationId]
/// * [participantId] - The caller’s registration
/// * [audience] - Who may read the response
/// * [granted] - true grants, false withdraws
@BuiltValue()
abstract class AlumniFeedbackGrantChoiceDto
    implements
        Built<AlumniFeedbackGrantChoiceDto,
            AlumniFeedbackGrantChoiceDtoBuilder> {
  /// Replay key; the same request applies once
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  /// Latest version seen (0: none)
  @BuiltValueField(wireName: r'expectedVersion')
  num get expectedVersion;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// The caller’s registration
  @BuiltValueField(wireName: r'participant_id')
  String get participantId;

  /// Who may read the response
  @BuiltValueField(wireName: r'audience')
  String get audience;

  /// true grants, false withdraws
  @BuiltValueField(wireName: r'granted')
  bool get granted;

  AlumniFeedbackGrantChoiceDto._();

  factory AlumniFeedbackGrantChoiceDto(
          [void updates(AlumniFeedbackGrantChoiceDtoBuilder b)]) =
      _$AlumniFeedbackGrantChoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniFeedbackGrantChoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniFeedbackGrantChoiceDto> get serializer =>
      _$AlumniFeedbackGrantChoiceDtoSerializer();
}

class _$AlumniFeedbackGrantChoiceDtoSerializer
    implements PrimitiveSerializer<AlumniFeedbackGrantChoiceDto> {
  @override
  final Iterable<Type> types = const [
    AlumniFeedbackGrantChoiceDto,
    _$AlumniFeedbackGrantChoiceDto
  ];

  @override
  final String wireName = r'AlumniFeedbackGrantChoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniFeedbackGrantChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(String),
    );
    yield r'expectedVersion';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'participant_id';
    yield serializers.serialize(
      object.participantId,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'granted';
    yield serializers.serialize(
      object.granted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniFeedbackGrantChoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniFeedbackGrantChoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenance = valueDes;
          break;
        case r'expectedVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'participant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.participantId = valueDes;
          break;
        case r'audience':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.audience = valueDes;
          break;
        case r'granted':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.granted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniFeedbackGrantChoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniFeedbackGrantChoiceDtoBuilder();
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
