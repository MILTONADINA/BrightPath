//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_employment_complaint_dto.g.dart';

/// CreateEmploymentComplaintDto
///
/// Properties:
/// * [intentId] - Client-generated intake intent id; a replay returns the same case
/// * [category]
/// * [allegationRef] - Opaque reference to the allegation record held elsewhere. Allegation text is never accepted.
@BuiltValue()
abstract class CreateEmploymentComplaintDto
    implements
        Built<
          CreateEmploymentComplaintDto,
          CreateEmploymentComplaintDtoBuilder
        > {
  /// Client-generated intake intent id; a replay returns the same case
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'category')
  CreateEmploymentComplaintDtoCategoryEnum get category;
  // enum categoryEnum {  workplace_grievance,  conduct_concern,  };

  /// Opaque reference to the allegation record held elsewhere. Allegation text is never accepted.
  @BuiltValueField(wireName: r'allegation_ref')
  String get allegationRef;

  CreateEmploymentComplaintDto._();

  factory CreateEmploymentComplaintDto([
    void updates(CreateEmploymentComplaintDtoBuilder b),
  ]) = _$CreateEmploymentComplaintDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEmploymentComplaintDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEmploymentComplaintDto> get serializer =>
      _$CreateEmploymentComplaintDtoSerializer();
}

class _$CreateEmploymentComplaintDtoSerializer
    implements PrimitiveSerializer<CreateEmploymentComplaintDto> {
  @override
  final Iterable<Type> types = const [
    CreateEmploymentComplaintDto,
    _$CreateEmploymentComplaintDto,
  ];

  @override
  final String wireName = r'CreateEmploymentComplaintDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEmploymentComplaintDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(CreateEmploymentComplaintDtoCategoryEnum),
    );
    yield r'allegation_ref';
    yield serializers.serialize(
      object.allegationRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEmploymentComplaintDto object, {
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
    required CreateEmploymentComplaintDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateEmploymentComplaintDtoCategoryEnum,
                    ),
                  )
                  as CreateEmploymentComplaintDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'allegation_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.allegationRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEmploymentComplaintDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEmploymentComplaintDtoBuilder();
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

class CreateEmploymentComplaintDtoCategoryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'workplace_grievance')
  static const CreateEmploymentComplaintDtoCategoryEnum workplaceGrievance =
      _$createEmploymentComplaintDtoCategoryEnum_workplaceGrievance;
  @BuiltValueEnumConst(wireName: r'conduct_concern')
  static const CreateEmploymentComplaintDtoCategoryEnum conductConcern =
      _$createEmploymentComplaintDtoCategoryEnum_conductConcern;

  static Serializer<CreateEmploymentComplaintDtoCategoryEnum> get serializer =>
      _$createEmploymentComplaintDtoCategoryEnumSerializer;

  const CreateEmploymentComplaintDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<CreateEmploymentComplaintDtoCategoryEnum> get values =>
      _$createEmploymentComplaintDtoCategoryEnumValues;
  static CreateEmploymentComplaintDtoCategoryEnum valueOf(String name) =>
      _$createEmploymentComplaintDtoCategoryEnumValueOf(name);
}
