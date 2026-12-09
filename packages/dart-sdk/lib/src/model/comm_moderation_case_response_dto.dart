//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/comm_moderation_step_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_case_response_dto.g.dart';

/// CommModerationCaseResponseDto
///
/// Properties:
/// * [reportId]
/// * [state]
/// * [purpose]
/// * [reasonCode]
/// * [evidenceDigest] - Digest of the reported content; the content itself is not returned
/// * [steps]
@BuiltValue()
abstract class CommModerationCaseResponseDto
    implements
        Built<
          CommModerationCaseResponseDto,
          CommModerationCaseResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'report_id')
  String get reportId;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  /// Digest of the reported content; the content itself is not returned
  @BuiltValueField(wireName: r'evidence_digest')
  String get evidenceDigest;

  @BuiltValueField(wireName: r'steps')
  BuiltList<CommModerationStepResponseDto> get steps;

  CommModerationCaseResponseDto._();

  factory CommModerationCaseResponseDto([
    void updates(CommModerationCaseResponseDtoBuilder b),
  ]) = _$CommModerationCaseResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationCaseResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationCaseResponseDto> get serializer =>
      _$CommModerationCaseResponseDtoSerializer();
}

class _$CommModerationCaseResponseDtoSerializer
    implements PrimitiveSerializer<CommModerationCaseResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationCaseResponseDto,
    _$CommModerationCaseResponseDto,
  ];

  @override
  final String wireName = r'CommModerationCaseResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationCaseResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'report_id';
    yield serializers.serialize(
      object.reportId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    yield r'evidence_digest';
    yield serializers.serialize(
      object.evidenceDigest,
      specifiedType: const FullType(String),
    );
    yield r'steps';
    yield serializers.serialize(
      object.steps,
      specifiedType: const FullType(BuiltList, [
        FullType(CommModerationStepResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationCaseResponseDto object, {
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
    required CommModerationCaseResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'report_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reportId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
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
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        case r'evidence_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceDigest = valueDes;
          break;
        case r'steps':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CommModerationStepResponseDto),
                    ]),
                  )
                  as BuiltList<CommModerationStepResponseDto>;
          result.steps.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationCaseResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationCaseResponseDtoBuilder();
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
