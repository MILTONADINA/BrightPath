//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_instant_dto.g.dart';

/// AlumniContributionInstantDto
///
/// Properties:
/// * [local] - Value in the school-local calendar, as written by the source
/// * [timezoneCalendarVersion] - Timezone/calendar version of the local value
/// * [source_] - Operation that produced the instant
@BuiltValue()
abstract class AlumniContributionInstantDto
    implements
        Built<
          AlumniContributionInstantDto,
          AlumniContributionInstantDtoBuilder
        > {
  /// Value in the school-local calendar, as written by the source
  @BuiltValueField(wireName: r'local')
  String get local;

  /// Timezone/calendar version of the local value
  @BuiltValueField(wireName: r'timezone_calendar_version')
  String get timezoneCalendarVersion;

  /// Operation that produced the instant
  @BuiltValueField(wireName: r'source')
  String get source_;

  AlumniContributionInstantDto._();

  factory AlumniContributionInstantDto([
    void updates(AlumniContributionInstantDtoBuilder b),
  ]) = _$AlumniContributionInstantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionInstantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionInstantDto> get serializer =>
      _$AlumniContributionInstantDtoSerializer();
}

class _$AlumniContributionInstantDtoSerializer
    implements PrimitiveSerializer<AlumniContributionInstantDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionInstantDto,
    _$AlumniContributionInstantDto,
  ];

  @override
  final String wireName = r'AlumniContributionInstantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionInstantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'local';
    yield serializers.serialize(
      object.local,
      specifiedType: const FullType(String),
    );
    yield r'timezone_calendar_version';
    yield serializers.serialize(
      object.timezoneCalendarVersion,
      specifiedType: const FullType(String),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionInstantDto object, {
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
    required AlumniContributionInstantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'local':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.local = valueDes;
          break;
        case r'timezone_calendar_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezoneCalendarVersion = valueDes;
          break;
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.source_ = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionInstantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionInstantDtoBuilder();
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
