//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'registration_coverage_mappings_dto.g.dart';

/// RegistrationCoverageMappingsDto
///
/// Properties:
/// * [registration] - Independent registration mapping present
/// * [timetable] - Independent timetable mapping present
/// * [attendance] - Independent attendance mapping present
/// * [progression] - Independent progression mapping present
/// * [examination] - Independent examination mapping present
@BuiltValue()
abstract class RegistrationCoverageMappingsDto
    implements
        Built<
          RegistrationCoverageMappingsDto,
          RegistrationCoverageMappingsDtoBuilder
        > {
  /// Independent registration mapping present
  @BuiltValueField(wireName: r'registration')
  bool? get registration;

  /// Independent timetable mapping present
  @BuiltValueField(wireName: r'timetable')
  bool? get timetable;

  /// Independent attendance mapping present
  @BuiltValueField(wireName: r'attendance')
  bool? get attendance;

  /// Independent progression mapping present
  @BuiltValueField(wireName: r'progression')
  bool? get progression;

  /// Independent examination mapping present
  @BuiltValueField(wireName: r'examination')
  bool? get examination;

  RegistrationCoverageMappingsDto._();

  factory RegistrationCoverageMappingsDto([
    void updates(RegistrationCoverageMappingsDtoBuilder b),
  ]) = _$RegistrationCoverageMappingsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegistrationCoverageMappingsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegistrationCoverageMappingsDto> get serializer =>
      _$RegistrationCoverageMappingsDtoSerializer();
}

class _$RegistrationCoverageMappingsDtoSerializer
    implements PrimitiveSerializer<RegistrationCoverageMappingsDto> {
  @override
  final Iterable<Type> types = const [
    RegistrationCoverageMappingsDto,
    _$RegistrationCoverageMappingsDto,
  ];

  @override
  final String wireName = r'RegistrationCoverageMappingsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegistrationCoverageMappingsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.registration != null) {
      yield r'registration';
      yield serializers.serialize(
        object.registration,
        specifiedType: const FullType(bool),
      );
    }
    if (object.timetable != null) {
      yield r'timetable';
      yield serializers.serialize(
        object.timetable,
        specifiedType: const FullType(bool),
      );
    }
    if (object.attendance != null) {
      yield r'attendance';
      yield serializers.serialize(
        object.attendance,
        specifiedType: const FullType(bool),
      );
    }
    if (object.progression != null) {
      yield r'progression';
      yield serializers.serialize(
        object.progression,
        specifiedType: const FullType(bool),
      );
    }
    if (object.examination != null) {
      yield r'examination';
      yield serializers.serialize(
        object.examination,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RegistrationCoverageMappingsDto object, {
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
    required RegistrationCoverageMappingsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'registration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.registration = valueDes;
          break;
        case r'timetable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.timetable = valueDes;
          break;
        case r'attendance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.attendance = valueDes;
          break;
        case r'progression':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.progression = valueDes;
          break;
        case r'examination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.examination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegistrationCoverageMappingsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegistrationCoverageMappingsDtoBuilder();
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
