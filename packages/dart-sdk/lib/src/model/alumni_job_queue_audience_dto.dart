//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_job_queue_audience_dto.g.dart';

/// AlumniJobQueueAudienceDto
///
/// Properties:
/// * [graduationYears] - Graduation-year audiences
/// * [programmeCount] - Number of programme audiences (ids are not exposed)
@BuiltValue()
abstract class AlumniJobQueueAudienceDto
    implements
        Built<AlumniJobQueueAudienceDto, AlumniJobQueueAudienceDtoBuilder> {
  /// Graduation-year audiences
  @BuiltValueField(wireName: r'graduation_years')
  BuiltList<num> get graduationYears;

  /// Number of programme audiences (ids are not exposed)
  @BuiltValueField(wireName: r'programme_count')
  num get programmeCount;

  AlumniJobQueueAudienceDto._();

  factory AlumniJobQueueAudienceDto([
    void updates(AlumniJobQueueAudienceDtoBuilder b),
  ]) = _$AlumniJobQueueAudienceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJobQueueAudienceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJobQueueAudienceDto> get serializer =>
      _$AlumniJobQueueAudienceDtoSerializer();
}

class _$AlumniJobQueueAudienceDtoSerializer
    implements PrimitiveSerializer<AlumniJobQueueAudienceDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJobQueueAudienceDto,
    _$AlumniJobQueueAudienceDto,
  ];

  @override
  final String wireName = r'AlumniJobQueueAudienceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJobQueueAudienceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'graduation_years';
    yield serializers.serialize(
      object.graduationYears,
      specifiedType: const FullType(BuiltList, [FullType(num)]),
    );
    yield r'programme_count';
    yield serializers.serialize(
      object.programmeCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJobQueueAudienceDto object, {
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
    required AlumniJobQueueAudienceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'graduation_years':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [FullType(num)]),
                  )
                  as BuiltList<num>;
          result.graduationYears.replace(valueDes);
          break;
        case r'programme_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.programmeCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJobQueueAudienceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJobQueueAudienceDtoBuilder();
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
