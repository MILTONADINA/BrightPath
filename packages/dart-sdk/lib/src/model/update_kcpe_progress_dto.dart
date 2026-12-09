//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_kcpe_progress_dto.g.dart';

/// UpdateKCPEProgressDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [moduleId] - Module identifier
/// * [progressPercentage] - Progress percentage
/// * [isComplete] - Whether the module is complete
@BuiltValue()
abstract class UpdateKCPEProgressDto
    implements Built<UpdateKCPEProgressDto, UpdateKCPEProgressDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Module identifier
  @BuiltValueField(wireName: r'module_id')
  String? get moduleId;

  /// Progress percentage
  @BuiltValueField(wireName: r'progress_percentage')
  num? get progressPercentage;

  /// Whether the module is complete
  @BuiltValueField(wireName: r'is_complete')
  bool? get isComplete;

  UpdateKCPEProgressDto._();

  factory UpdateKCPEProgressDto([
    void updates(UpdateKCPEProgressDtoBuilder b),
  ]) = _$UpdateKCPEProgressDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateKCPEProgressDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateKCPEProgressDto> get serializer =>
      _$UpdateKCPEProgressDtoSerializer();
}

class _$UpdateKCPEProgressDtoSerializer
    implements PrimitiveSerializer<UpdateKCPEProgressDto> {
  @override
  final Iterable<Type> types = const [
    UpdateKCPEProgressDto,
    _$UpdateKCPEProgressDto,
  ];

  @override
  final String wireName = r'UpdateKCPEProgressDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateKCPEProgressDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.moduleId != null) {
      yield r'module_id';
      yield serializers.serialize(
        object.moduleId,
        specifiedType: const FullType(String),
      );
    }
    if (object.progressPercentage != null) {
      yield r'progress_percentage';
      yield serializers.serialize(
        object.progressPercentage,
        specifiedType: const FullType(num),
      );
    }
    if (object.isComplete != null) {
      yield r'is_complete';
      yield serializers.serialize(
        object.isComplete,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateKCPEProgressDto object, {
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
    required UpdateKCPEProgressDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'module_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.moduleId = valueDes;
          break;
        case r'progress_percentage':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.progressPercentage = valueDes;
          break;
        case r'is_complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isComplete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateKCPEProgressDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateKCPEProgressDtoBuilder();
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
