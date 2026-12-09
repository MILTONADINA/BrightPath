//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tertiary_attendance_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_roster_learner_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_roster_response_dto.g.dart';

/// TertiaryAttendanceRosterResponseDto
///
/// Properties:
/// * [sessionId]
/// * [rosterVersion]
/// * [policyId]
/// * [policyVersion]
/// * [learners]
/// * [meta]
@BuiltValue()
abstract class TertiaryAttendanceRosterResponseDto
    implements
        Built<
          TertiaryAttendanceRosterResponseDto,
          TertiaryAttendanceRosterResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'roster_version')
  num get rosterVersion;

  @BuiltValueField(wireName: r'policy_id')
  String? get policyId;

  @BuiltValueField(wireName: r'policy_version')
  num? get policyVersion;

  @BuiltValueField(wireName: r'learners')
  BuiltList<TertiaryAttendanceRosterLearnerDto> get learners;

  @BuiltValueField(wireName: r'meta')
  TertiaryAttendancePageMetaDto get meta;

  TertiaryAttendanceRosterResponseDto._();

  factory TertiaryAttendanceRosterResponseDto([
    void updates(TertiaryAttendanceRosterResponseDtoBuilder b),
  ]) = _$TertiaryAttendanceRosterResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceRosterResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceRosterResponseDto> get serializer =>
      _$TertiaryAttendanceRosterResponseDtoSerializer();
}

class _$TertiaryAttendanceRosterResponseDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceRosterResponseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceRosterResponseDto,
    _$TertiaryAttendanceRosterResponseDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceRosterResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceRosterResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'roster_version';
    yield serializers.serialize(
      object.rosterVersion,
      specifiedType: const FullType(num),
    );
    yield r'policy_id';
    yield object.policyId == null
        ? null
        : serializers.serialize(
            object.policyId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'learners';
    yield serializers.serialize(
      object.learners,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryAttendanceRosterLearnerDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TertiaryAttendancePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceRosterResponseDto object, {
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
    required TertiaryAttendanceRosterResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
          break;
        case r'roster_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rosterVersion = valueDes;
          break;
        case r'policy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyId = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
          break;
        case r'learners':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryAttendanceRosterLearnerDto),
                    ]),
                  )
                  as BuiltList<TertiaryAttendanceRosterLearnerDto>;
          result.learners.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendancePageMetaDto,
                    ),
                  )
                  as TertiaryAttendancePageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceRosterResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceRosterResponseDtoBuilder();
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
