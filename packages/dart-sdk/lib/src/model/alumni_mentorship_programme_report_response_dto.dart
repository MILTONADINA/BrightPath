//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_mentorship_report_measure_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_programme_report_response_dto.g.dart';

/// AlumniMentorshipProgrammeReportResponseDto
///
/// Properties:
/// * [inventoryId]
/// * [generatedAt]
/// * [measures]
@BuiltValue()
abstract class AlumniMentorshipProgrammeReportResponseDto
    implements
        Built<
          AlumniMentorshipProgrammeReportResponseDto,
          AlumniMentorshipProgrammeReportResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'inventoryId')
  String? get inventoryId;

  @BuiltValueField(wireName: r'generatedAt')
  DateTime get generatedAt;

  @BuiltValueField(wireName: r'measures')
  BuiltList<AlumniMentorshipReportMeasureResponseDto> get measures;

  AlumniMentorshipProgrammeReportResponseDto._();

  factory AlumniMentorshipProgrammeReportResponseDto([
    void updates(AlumniMentorshipProgrammeReportResponseDtoBuilder b),
  ]) = _$AlumniMentorshipProgrammeReportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipProgrammeReportResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipProgrammeReportResponseDto>
  get serializer => _$AlumniMentorshipProgrammeReportResponseDtoSerializer();
}

class _$AlumniMentorshipProgrammeReportResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipProgrammeReportResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipProgrammeReportResponseDto,
    _$AlumniMentorshipProgrammeReportResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipProgrammeReportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipProgrammeReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'inventoryId';
    yield object.inventoryId == null
        ? null
        : serializers.serialize(
            object.inventoryId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'generatedAt';
    yield serializers.serialize(
      object.generatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'measures';
    yield serializers.serialize(
      object.measures,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniMentorshipReportMeasureResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipProgrammeReportResponseDto object, {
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
    required AlumniMentorshipProgrammeReportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'inventoryId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.inventoryId = valueDes;
          break;
        case r'generatedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.generatedAt = valueDes;
          break;
        case r'measures':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniMentorshipReportMeasureResponseDto),
                    ]),
                  )
                  as BuiltList<AlumniMentorshipReportMeasureResponseDto>;
          result.measures.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipProgrammeReportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipProgrammeReportResponseDtoBuilder();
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
