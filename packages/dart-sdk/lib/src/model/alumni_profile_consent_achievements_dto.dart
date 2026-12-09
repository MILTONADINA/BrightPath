//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_achievements_dto.g.dart';

/// AlumniProfileConsentAchievementsDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [expectedVersion] - Version the client last read (0 when none exists)
/// * [entries] - Each entry at most 200 characters
@BuiltValue()
abstract class AlumniProfileConsentAchievementsDto
    implements
        Built<
          AlumniProfileConsentAchievementsDto,
          AlumniProfileConsentAchievementsDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client last read (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Each entry at most 200 characters
  @BuiltValueField(wireName: r'entries')
  BuiltList<String> get entries;

  AlumniProfileConsentAchievementsDto._();

  factory AlumniProfileConsentAchievementsDto([
    void updates(AlumniProfileConsentAchievementsDtoBuilder b),
  ]) = _$AlumniProfileConsentAchievementsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentAchievementsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentAchievementsDto> get serializer =>
      _$AlumniProfileConsentAchievementsDtoSerializer();
}

class _$AlumniProfileConsentAchievementsDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentAchievementsDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentAchievementsDto,
    _$AlumniProfileConsentAchievementsDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentAchievementsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentAchievementsDto object, {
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
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentAchievementsDto object, {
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
    required AlumniProfileConsentAchievementsDtoBuilder result,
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
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.entries.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentAchievementsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentAchievementsDtoBuilder();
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
