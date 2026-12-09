//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_complaint_dto.g.dart';

/// AlumniMentorshipComplaintDto
///
/// Properties:
/// * [intentId]
/// * [category]
/// * [summary]
@BuiltValue()
abstract class AlumniMentorshipComplaintDto
    implements
        Built<
          AlumniMentorshipComplaintDto,
          AlumniMentorshipComplaintDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'category')
  AlumniMentorshipComplaintDtoCategoryEnum get category;
  // enum categoryEnum {  CONDUCT,  SAFETY,  CONTACT,  OTHER,  };

  @BuiltValueField(wireName: r'summary')
  String get summary;

  AlumniMentorshipComplaintDto._();

  factory AlumniMentorshipComplaintDto([
    void updates(AlumniMentorshipComplaintDtoBuilder b),
  ]) = _$AlumniMentorshipComplaintDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipComplaintDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipComplaintDto> get serializer =>
      _$AlumniMentorshipComplaintDtoSerializer();
}

class _$AlumniMentorshipComplaintDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipComplaintDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipComplaintDto,
    _$AlumniMentorshipComplaintDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipComplaintDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipComplaintDto object, {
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
      specifiedType: const FullType(AlumniMentorshipComplaintDtoCategoryEnum),
    );
    yield r'summary';
    yield serializers.serialize(
      object.summary,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipComplaintDto object, {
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
    required AlumniMentorshipComplaintDtoBuilder result,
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
                      AlumniMentorshipComplaintDtoCategoryEnum,
                    ),
                  )
                  as AlumniMentorshipComplaintDtoCategoryEnum;
          result.category = valueDes;
          break;
        case r'summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.summary = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipComplaintDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipComplaintDtoBuilder();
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

class AlumniMentorshipComplaintDtoCategoryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONDUCT')
  static const AlumniMentorshipComplaintDtoCategoryEnum CONDUCT =
      _$alumniMentorshipComplaintDtoCategoryEnum_CONDUCT;
  @BuiltValueEnumConst(wireName: r'SAFETY')
  static const AlumniMentorshipComplaintDtoCategoryEnum SAFETY =
      _$alumniMentorshipComplaintDtoCategoryEnum_SAFETY;
  @BuiltValueEnumConst(wireName: r'CONTACT')
  static const AlumniMentorshipComplaintDtoCategoryEnum CONTACT =
      _$alumniMentorshipComplaintDtoCategoryEnum_CONTACT;
  @BuiltValueEnumConst(wireName: r'OTHER')
  static const AlumniMentorshipComplaintDtoCategoryEnum OTHER =
      _$alumniMentorshipComplaintDtoCategoryEnum_OTHER;

  static Serializer<AlumniMentorshipComplaintDtoCategoryEnum> get serializer =>
      _$alumniMentorshipComplaintDtoCategoryEnumSerializer;

  const AlumniMentorshipComplaintDtoCategoryEnum._(String name) : super(name);

  static BuiltSet<AlumniMentorshipComplaintDtoCategoryEnum> get values =>
      _$alumniMentorshipComplaintDtoCategoryEnumValues;
  static AlumniMentorshipComplaintDtoCategoryEnum valueOf(String name) =>
      _$alumniMentorshipComplaintDtoCategoryEnumValueOf(name);
}
