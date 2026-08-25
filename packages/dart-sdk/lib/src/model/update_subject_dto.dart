//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_subject_dto.g.dart';

/// UpdateSubjectDto
///
/// Properties:
/// * [name] - Subject name
/// * [code] - Subject code
/// * [description] - Subject description
/// * [category] - Subject category
/// * [departmentId] - Owning academic department UUID
/// * [isActive] - Whether the subject is active
@BuiltValue()
abstract class UpdateSubjectDto
    implements Built<UpdateSubjectDto, UpdateSubjectDtoBuilder> {
  /// Subject name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Subject code
  @BuiltValueField(wireName: r'code')
  String? get code;

  /// Subject description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Subject category
  @BuiltValueField(wireName: r'category')
  UpdateSubjectDtoCategoryEnum? get category;
  // enum categoryEnum {  core,  elective,  co-curricular,  };

  /// Owning academic department UUID
  @BuiltValueField(wireName: r'department_id')
  String? get departmentId;

  /// Whether the subject is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateSubjectDto._();

  factory UpdateSubjectDto([void updates(UpdateSubjectDtoBuilder b)]) =
      _$UpdateSubjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSubjectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSubjectDto> get serializer =>
      _$UpdateSubjectDtoSerializer();
}

class _$UpdateSubjectDtoSerializer
    implements PrimitiveSerializer<UpdateSubjectDto> {
  @override
  final Iterable<Type> types = const [UpdateSubjectDto, _$UpdateSubjectDto];

  @override
  final String wireName = r'UpdateSubjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSubjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(UpdateSubjectDtoCategoryEnum),
      );
    }
    if (object.departmentId != null) {
      yield r'department_id';
      yield serializers.serialize(
        object.departmentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateSubjectDto object, {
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
    required UpdateSubjectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UpdateSubjectDtoCategoryEnum),
                  )
                  as UpdateSubjectDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'department_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departmentId = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateSubjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSubjectDtoBuilder();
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

class UpdateSubjectDtoCategoryEnum extends EnumClass {
  /// Subject category
  @BuiltValueEnumConst(wireName: r'core')
  static const UpdateSubjectDtoCategoryEnum core =
      _$updateSubjectDtoCategoryEnum_core;

  /// Subject category
  @BuiltValueEnumConst(wireName: r'elective')
  static const UpdateSubjectDtoCategoryEnum elective =
      _$updateSubjectDtoCategoryEnum_elective;

  /// Subject category
  @BuiltValueEnumConst(wireName: r'co-curricular')
  static const UpdateSubjectDtoCategoryEnum coCurricular =
      _$updateSubjectDtoCategoryEnum_coCurricular;

  static Serializer<UpdateSubjectDtoCategoryEnum> get serializer =>
      _$updateSubjectDtoCategoryEnumSerializer;

  const UpdateSubjectDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<UpdateSubjectDtoCategoryEnum> get values =>
      _$updateSubjectDtoCategoryEnumValues;
  static UpdateSubjectDtoCategoryEnum valueOf(String name) =>
      _$updateSubjectDtoCategoryEnumValueOf(name);
}
