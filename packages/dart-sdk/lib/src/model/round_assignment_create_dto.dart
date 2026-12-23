//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'round_assignment_create_dto.g.dart';

/// RoundAssignmentCreateDto
///
/// Properties:
/// * [id] - Client id; the intent_id
/// * [roundId]
/// * [officerId]
/// * [windowStart]
/// * [windowEnd]
/// * [requiredCheckpoints]
/// * [requireLocationFix]
/// * [requireCaptureInWindow]
/// * [allowLate]
/// * [reasonReference]
/// * [evidenceReference]
@BuiltValue()
abstract class RoundAssignmentCreateDto
    implements
        Built<RoundAssignmentCreateDto, RoundAssignmentCreateDtoBuilder> {
  /// Client id; the intent_id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'round_id')
  String get roundId;

  @BuiltValueField(wireName: r'officer_id')
  String get officerId;

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  @BuiltValueField(wireName: r'required_checkpoints')
  BuiltList<String> get requiredCheckpoints;

  @BuiltValueField(wireName: r'require_location_fix')
  bool get requireLocationFix;

  @BuiltValueField(wireName: r'require_capture_in_window')
  bool get requireCaptureInWindow;

  @BuiltValueField(wireName: r'allow_late')
  bool get allowLate;

  @BuiltValueField(wireName: r'reason_reference')
  String get reasonReference;

  @BuiltValueField(wireName: r'evidence_reference')
  String get evidenceReference;

  RoundAssignmentCreateDto._();

  factory RoundAssignmentCreateDto(
          [void updates(RoundAssignmentCreateDtoBuilder b)]) =
      _$RoundAssignmentCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoundAssignmentCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoundAssignmentCreateDto> get serializer =>
      _$RoundAssignmentCreateDtoSerializer();
}

class _$RoundAssignmentCreateDtoSerializer
    implements PrimitiveSerializer<RoundAssignmentCreateDto> {
  @override
  final Iterable<Type> types = const [
    RoundAssignmentCreateDto,
    _$RoundAssignmentCreateDto
  ];

  @override
  final String wireName = r'RoundAssignmentCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoundAssignmentCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'round_id';
    yield serializers.serialize(
      object.roundId,
      specifiedType: const FullType(String),
    );
    yield r'officer_id';
    yield serializers.serialize(
      object.officerId,
      specifiedType: const FullType(String),
    );
    yield r'window_start';
    yield serializers.serialize(
      object.windowStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'window_end';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'required_checkpoints';
    yield serializers.serialize(
      object.requiredCheckpoints,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'require_location_fix';
    yield serializers.serialize(
      object.requireLocationFix,
      specifiedType: const FullType(bool),
    );
    yield r'require_capture_in_window';
    yield serializers.serialize(
      object.requireCaptureInWindow,
      specifiedType: const FullType(bool),
    );
    yield r'allow_late';
    yield serializers.serialize(
      object.allowLate,
      specifiedType: const FullType(bool),
    );
    yield r'reason_reference';
    yield serializers.serialize(
      object.reasonReference,
      specifiedType: const FullType(String),
    );
    yield r'evidence_reference';
    yield serializers.serialize(
      object.evidenceReference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoundAssignmentCreateDto object, {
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
    required RoundAssignmentCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'round_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.roundId = valueDes;
          break;
        case r'officer_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.officerId = valueDes;
          break;
        case r'window_start':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'required_checkpoints':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.requiredCheckpoints.replace(valueDes);
          break;
        case r'require_location_fix':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.requireLocationFix = valueDes;
          break;
        case r'require_capture_in_window':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.requireCaptureInWindow = valueDes;
          break;
        case r'allow_late':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.allowLate = valueDes;
          break;
        case r'reason_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasonReference = valueDes;
          break;
        case r'evidence_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceReference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoundAssignmentCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoundAssignmentCreateDtoBuilder();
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
