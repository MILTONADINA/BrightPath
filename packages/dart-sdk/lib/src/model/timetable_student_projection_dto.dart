//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/timetable_projection_version_dto.dart';
import 'package:brightpath_api/src/model/timetable_projection_slot_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/timetable_projection_conflict_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_student_projection_dto.g.dart';

/// TimetableStudentProjectionDto
///
/// Properties:
/// * [allocationModel]
/// * [version]
/// * [retained]
/// * [versionConflicts]
/// * [slots]
@BuiltValue()
abstract class TimetableStudentProjectionDto
    implements
        Built<
          TimetableStudentProjectionDto,
          TimetableStudentProjectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'allocation_model')
  String get allocationModel;

  @BuiltValueField(wireName: r'version')
  TimetableProjectionVersionDto get version;

  @BuiltValueField(wireName: r'retained')
  bool get retained;

  @BuiltValueField(wireName: r'version_conflicts')
  BuiltList<TimetableProjectionConflictDto> get versionConflicts;

  @BuiltValueField(wireName: r'slots')
  BuiltList<TimetableProjectionSlotDto> get slots;

  TimetableStudentProjectionDto._();

  factory TimetableStudentProjectionDto([
    void updates(TimetableStudentProjectionDtoBuilder b),
  ]) = _$TimetableStudentProjectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableStudentProjectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableStudentProjectionDto> get serializer =>
      _$TimetableStudentProjectionDtoSerializer();
}

class _$TimetableStudentProjectionDtoSerializer
    implements PrimitiveSerializer<TimetableStudentProjectionDto> {
  @override
  final Iterable<Type> types = const [
    TimetableStudentProjectionDto,
    _$TimetableStudentProjectionDto,
  ];

  @override
  final String wireName = r'TimetableStudentProjectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableStudentProjectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'allocation_model';
    yield serializers.serialize(
      object.allocationModel,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(TimetableProjectionVersionDto),
    );
    yield r'retained';
    yield serializers.serialize(
      object.retained,
      specifiedType: const FullType(bool),
    );
    yield r'version_conflicts';
    yield serializers.serialize(
      object.versionConflicts,
      specifiedType: const FullType(BuiltList, [
        FullType(TimetableProjectionConflictDto),
      ]),
    );
    yield r'slots';
    yield serializers.serialize(
      object.slots,
      specifiedType: const FullType(BuiltList, [
        FullType(TimetableProjectionSlotDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableStudentProjectionDto object, {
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
    required TimetableStudentProjectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'allocation_model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.allocationModel = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableProjectionVersionDto,
                    ),
                  )
                  as TimetableProjectionVersionDto;
          result.version.replace(valueDes);
          break;
        case r'retained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.retained = valueDes;
          break;
        case r'version_conflicts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TimetableProjectionConflictDto),
                    ]),
                  )
                  as BuiltList<TimetableProjectionConflictDto>;
          result.versionConflicts.replace(valueDes);
          break;
        case r'slots':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TimetableProjectionSlotDto),
                    ]),
                  )
                  as BuiltList<TimetableProjectionSlotDto>;
          result.slots.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableStudentProjectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableStudentProjectionDtoBuilder();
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
