//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_university_application_dto.g.dart';

/// UpdateUniversityApplicationDto
///
/// Properties:
/// * [status] - Application status
/// * [notes] - Additional notes
/// * [decisionDate] - Decision date in ISO 8601 format
@BuiltValue()
abstract class UpdateUniversityApplicationDto
    implements
        Built<
          UpdateUniversityApplicationDto,
          UpdateUniversityApplicationDtoBuilder
        > {
  /// Application status
  @BuiltValueField(wireName: r'status')
  UpdateUniversityApplicationDtoStatusEnum? get status;
  // enum statusEnum {  pending,  drafting,  submitted,  under_review,  accepted,  waitlisted,  rejected,  enrolled,  };

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Decision date in ISO 8601 format
  @BuiltValueField(wireName: r'decision_date')
  String? get decisionDate;

  UpdateUniversityApplicationDto._();

  factory UpdateUniversityApplicationDto([
    void updates(UpdateUniversityApplicationDtoBuilder b),
  ]) = _$UpdateUniversityApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateUniversityApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateUniversityApplicationDto> get serializer =>
      _$UpdateUniversityApplicationDtoSerializer();
}

class _$UpdateUniversityApplicationDtoSerializer
    implements PrimitiveSerializer<UpdateUniversityApplicationDto> {
  @override
  final Iterable<Type> types = const [
    UpdateUniversityApplicationDto,
    _$UpdateUniversityApplicationDto,
  ];

  @override
  final String wireName = r'UpdateUniversityApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateUniversityApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateUniversityApplicationDtoStatusEnum),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.decisionDate != null) {
      yield r'decision_date';
      yield serializers.serialize(
        object.decisionDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateUniversityApplicationDto object, {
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
    required UpdateUniversityApplicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateUniversityApplicationDtoStatusEnum,
                    ),
                  )
                  as UpdateUniversityApplicationDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'decision_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateUniversityApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateUniversityApplicationDtoBuilder();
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

class UpdateUniversityApplicationDtoStatusEnum extends EnumClass {
  /// Application status
  @BuiltValueEnumConst(wireName: r'pending')
  static const UpdateUniversityApplicationDtoStatusEnum pending =
      _$updateUniversityApplicationDtoStatusEnum_pending;

  /// Application status
  @BuiltValueEnumConst(wireName: r'drafting')
  static const UpdateUniversityApplicationDtoStatusEnum drafting =
      _$updateUniversityApplicationDtoStatusEnum_drafting;

  /// Application status
  @BuiltValueEnumConst(wireName: r'submitted')
  static const UpdateUniversityApplicationDtoStatusEnum submitted =
      _$updateUniversityApplicationDtoStatusEnum_submitted;

  /// Application status
  @BuiltValueEnumConst(wireName: r'under_review')
  static const UpdateUniversityApplicationDtoStatusEnum underReview =
      _$updateUniversityApplicationDtoStatusEnum_underReview;

  /// Application status
  @BuiltValueEnumConst(wireName: r'accepted')
  static const UpdateUniversityApplicationDtoStatusEnum accepted =
      _$updateUniversityApplicationDtoStatusEnum_accepted;

  /// Application status
  @BuiltValueEnumConst(wireName: r'waitlisted')
  static const UpdateUniversityApplicationDtoStatusEnum waitlisted =
      _$updateUniversityApplicationDtoStatusEnum_waitlisted;

  /// Application status
  @BuiltValueEnumConst(wireName: r'rejected')
  static const UpdateUniversityApplicationDtoStatusEnum rejected =
      _$updateUniversityApplicationDtoStatusEnum_rejected;

  /// Application status
  @BuiltValueEnumConst(wireName: r'enrolled')
  static const UpdateUniversityApplicationDtoStatusEnum enrolled =
      _$updateUniversityApplicationDtoStatusEnum_enrolled;

  static Serializer<UpdateUniversityApplicationDtoStatusEnum> get serializer =>
      _$updateUniversityApplicationDtoStatusEnumSerializer;

  const UpdateUniversityApplicationDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateUniversityApplicationDtoStatusEnum> get values =>
      _$updateUniversityApplicationDtoStatusEnumValues;
  static UpdateUniversityApplicationDtoStatusEnum valueOf(String name) =>
      _$updateUniversityApplicationDtoStatusEnumValueOf(name);
}
