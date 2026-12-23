//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_policy_write_dto.g.dart';

/// LmsDiscussionPolicyWriteDto
///
/// Properties:
/// * [schoolId]
/// * [intentId]
/// * [baseVersion]
/// * [preparedBy]
/// * [reason]
/// * [evidenceRef]
/// * [appealWindowDays]
/// * [quarantineHidesDescendants]
@BuiltValue()
abstract class LmsDiscussionPolicyWriteDto
    implements
        Built<LmsDiscussionPolicyWriteDto, LmsDiscussionPolicyWriteDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'preparedBy')
  String get preparedBy;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'appealWindowDays')
  num get appealWindowDays;

  @BuiltValueField(wireName: r'quarantineHidesDescendants')
  bool get quarantineHidesDescendants;

  LmsDiscussionPolicyWriteDto._();

  factory LmsDiscussionPolicyWriteDto(
          [void updates(LmsDiscussionPolicyWriteDtoBuilder b)]) =
      _$LmsDiscussionPolicyWriteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionPolicyWriteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionPolicyWriteDto> get serializer =>
      _$LmsDiscussionPolicyWriteDtoSerializer();
}

class _$LmsDiscussionPolicyWriteDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionPolicyWriteDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionPolicyWriteDto,
    _$LmsDiscussionPolicyWriteDto
  ];

  @override
  final String wireName = r'LmsDiscussionPolicyWriteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionPolicyWriteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schoolId';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'preparedBy';
    yield serializers.serialize(
      object.preparedBy,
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
    yield r'appealWindowDays';
    yield serializers.serialize(
      object.appealWindowDays,
      specifiedType: const FullType(num),
    );
    yield r'quarantineHidesDescendants';
    yield serializers.serialize(
      object.quarantineHidesDescendants,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionPolicyWriteDto object, {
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
    required LmsDiscussionPolicyWriteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schoolId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'baseVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'preparedBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.preparedBy = valueDes;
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
        case r'appealWindowDays':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.appealWindowDays = valueDes;
          break;
        case r'quarantineHidesDescendants':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.quarantineHidesDescendants = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionPolicyWriteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionPolicyWriteDtoBuilder();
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
