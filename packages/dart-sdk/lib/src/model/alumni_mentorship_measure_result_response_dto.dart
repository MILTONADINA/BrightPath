//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_mentorship_measure_row_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_measure_result_response_dto.g.dart';

/// AlumniMentorshipMeasureResultResponseDto
///
/// Properties:
/// * [collected]
/// * [measure] - Present only when collected
/// * [status] - Present only when not collected
@BuiltValue()
abstract class AlumniMentorshipMeasureResultResponseDto
    implements
        Built<
          AlumniMentorshipMeasureResultResponseDto,
          AlumniMentorshipMeasureResultResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'collected')
  bool get collected;

  /// Present only when collected
  @BuiltValueField(wireName: r'measure')
  AlumniMentorshipMeasureRowResponseDto? get measure;

  /// Present only when not collected
  @BuiltValueField(wireName: r'status')
  AlumniMentorshipMeasureResultResponseDtoStatusEnum? get status;
  // enum statusEnum {  NOT_COLLECTED,  };

  AlumniMentorshipMeasureResultResponseDto._();

  factory AlumniMentorshipMeasureResultResponseDto([
    void updates(AlumniMentorshipMeasureResultResponseDtoBuilder b),
  ]) = _$AlumniMentorshipMeasureResultResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipMeasureResultResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipMeasureResultResponseDto> get serializer =>
      _$AlumniMentorshipMeasureResultResponseDtoSerializer();
}

class _$AlumniMentorshipMeasureResultResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipMeasureResultResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipMeasureResultResponseDto,
    _$AlumniMentorshipMeasureResultResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipMeasureResultResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipMeasureResultResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'collected';
    yield serializers.serialize(
      object.collected,
      specifiedType: const FullType(bool),
    );
    if (object.measure != null) {
      yield r'measure';
      yield serializers.serialize(
        object.measure,
        specifiedType: const FullType(AlumniMentorshipMeasureRowResponseDto),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(
          AlumniMentorshipMeasureResultResponseDtoStatusEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipMeasureResultResponseDto object, {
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
    required AlumniMentorshipMeasureResultResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'collected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.collected = valueDes;
          break;
        case r'measure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipMeasureRowResponseDto,
                    ),
                  )
                  as AlumniMentorshipMeasureRowResponseDto;
          result.measure.replace(valueDes);
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniMentorshipMeasureResultResponseDtoStatusEnum,
                    ),
                  )
                  as AlumniMentorshipMeasureResultResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipMeasureResultResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipMeasureResultResponseDtoBuilder();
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

class AlumniMentorshipMeasureResultResponseDtoStatusEnum extends EnumClass {
  /// Present only when not collected
  @BuiltValueEnumConst(wireName: r'NOT_COLLECTED')
  static const AlumniMentorshipMeasureResultResponseDtoStatusEnum
  NOT_COLLECTED =
      _$alumniMentorshipMeasureResultResponseDtoStatusEnum_NOT_COLLECTED;

  static Serializer<AlumniMentorshipMeasureResultResponseDtoStatusEnum>
  get serializer =>
      _$alumniMentorshipMeasureResultResponseDtoStatusEnumSerializer;

  const AlumniMentorshipMeasureResultResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<AlumniMentorshipMeasureResultResponseDtoStatusEnum>
  get values => _$alumniMentorshipMeasureResultResponseDtoStatusEnumValues;
  static AlumniMentorshipMeasureResultResponseDtoStatusEnum valueOf(
    String name,
  ) => _$alumniMentorshipMeasureResultResponseDtoStatusEnumValueOf(name);
}
