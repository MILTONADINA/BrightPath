//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_item_dto.g.dart';

/// Feature96LearnerBatchItemDto
///
/// Properties:
/// * [learnerNumber] - School learner number (unique key per school)
/// * [firstName]
/// * [lastName]
/// * [gradeLevelId] - Legacy placement metadata; not used for learner-only onboarding
/// * [classSectionId] - Legacy placement metadata; not used for learner-only onboarding
/// * [status]
/// * [dateOfBirth] - Only used when a new learner record must be created
/// * [gender] - Only used when a new learner record must be created
@BuiltValue()
abstract class Feature96LearnerBatchItemDto
    implements
        Built<
          Feature96LearnerBatchItemDto,
          Feature96LearnerBatchItemDtoBuilder
        > {
  /// School learner number (unique key per school)
  @BuiltValueField(wireName: r'learner_number')
  String get learnerNumber;

  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  /// Legacy placement metadata; not used for learner-only onboarding
  @BuiltValueField(wireName: r'grade_level_id')
  String? get gradeLevelId;

  /// Legacy placement metadata; not used for learner-only onboarding
  @BuiltValueField(wireName: r'class_section_id')
  String? get classSectionId;

  @BuiltValueField(wireName: r'status')
  Feature96LearnerBatchItemDtoStatusEnum get status;
  // enum statusEnum {  enrolled,  };

  /// Only used when a new learner record must be created
  @BuiltValueField(wireName: r'date_of_birth')
  Date? get dateOfBirth;

  /// Only used when a new learner record must be created
  @BuiltValueField(wireName: r'gender')
  String? get gender;

  Feature96LearnerBatchItemDto._();

  factory Feature96LearnerBatchItemDto([
    void updates(Feature96LearnerBatchItemDtoBuilder b),
  ]) = _$Feature96LearnerBatchItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchItemDto> get serializer =>
      _$Feature96LearnerBatchItemDtoSerializer();
}

class _$Feature96LearnerBatchItemDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchItemDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchItemDto,
    _$Feature96LearnerBatchItemDto,
  ];

  @override
  final String wireName = r'Feature96LearnerBatchItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_number';
    yield serializers.serialize(
      object.learnerNumber,
      specifiedType: const FullType(String),
    );
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
    if (object.gradeLevelId != null) {
      yield r'grade_level_id';
      yield serializers.serialize(
        object.gradeLevelId,
        specifiedType: const FullType(String),
      );
    }
    if (object.classSectionId != null) {
      yield r'class_section_id';
      yield serializers.serialize(
        object.classSectionId,
        specifiedType: const FullType(String),
      );
    }
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(Feature96LearnerBatchItemDtoStatusEnum),
    );
    if (object.dateOfBirth != null) {
      yield r'date_of_birth';
      yield serializers.serialize(
        object.dateOfBirth,
        specifiedType: const FullType(Date),
      );
    }
    if (object.gender != null) {
      yield r'gender';
      yield serializers.serialize(
        object.gender,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96LearnerBatchItemDto object, {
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
    required Feature96LearnerBatchItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerNumber = valueDes;
          break;
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
          break;
        case r'grade_level_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeLevelId = valueDes;
          break;
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96LearnerBatchItemDtoStatusEnum,
                    ),
                  )
                  as Feature96LearnerBatchItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'date_of_birth':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.dateOfBirth = valueDes;
          break;
        case r'gender':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gender = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96LearnerBatchItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchItemDtoBuilder();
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

class Feature96LearnerBatchItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'enrolled')
  static const Feature96LearnerBatchItemDtoStatusEnum enrolled =
      _$feature96LearnerBatchItemDtoStatusEnum_enrolled;

  static Serializer<Feature96LearnerBatchItemDtoStatusEnum> get serializer =>
      _$feature96LearnerBatchItemDtoStatusEnumSerializer;

  const Feature96LearnerBatchItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<Feature96LearnerBatchItemDtoStatusEnum> get values =>
      _$feature96LearnerBatchItemDtoStatusEnumValues;
  static Feature96LearnerBatchItemDtoStatusEnum valueOf(String name) =>
      _$feature96LearnerBatchItemDtoStatusEnumValueOf(name);
}
