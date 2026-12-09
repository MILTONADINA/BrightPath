//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'manifest_learner_dto.g.dart';

/// ManifestLearnerDto
///
/// Properties:
/// * [studentId]
/// * [name]
/// * [admissionNumber]
/// * [state]
@BuiltValue()
abstract class ManifestLearnerDto
    implements Built<ManifestLearnerDto, ManifestLearnerDtoBuilder> {
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'admissionNumber')
  String get admissionNumber;

  @BuiltValueField(wireName: r'state')
  ManifestLearnerDtoStateEnum get state;
  // enum stateEnum {  assigned,  boarded,  alighted,  uncertain,  };

  ManifestLearnerDto._();

  factory ManifestLearnerDto([void updates(ManifestLearnerDtoBuilder b)]) =
      _$ManifestLearnerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ManifestLearnerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ManifestLearnerDto> get serializer =>
      _$ManifestLearnerDtoSerializer();
}

class _$ManifestLearnerDtoSerializer
    implements PrimitiveSerializer<ManifestLearnerDto> {
  @override
  final Iterable<Type> types = const [ManifestLearnerDto, _$ManifestLearnerDto];

  @override
  final String wireName = r'ManifestLearnerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ManifestLearnerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'admissionNumber';
    yield serializers.serialize(
      object.admissionNumber,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ManifestLearnerDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ManifestLearnerDto object, {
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
    required ManifestLearnerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'admissionNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ManifestLearnerDtoStateEnum),
                  )
                  as ManifestLearnerDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ManifestLearnerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ManifestLearnerDtoBuilder();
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

class ManifestLearnerDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'assigned')
  static const ManifestLearnerDtoStateEnum assigned =
      _$manifestLearnerDtoStateEnum_assigned;
  @BuiltValueEnumConst(wireName: r'boarded')
  static const ManifestLearnerDtoStateEnum boarded =
      _$manifestLearnerDtoStateEnum_boarded;
  @BuiltValueEnumConst(wireName: r'alighted')
  static const ManifestLearnerDtoStateEnum alighted =
      _$manifestLearnerDtoStateEnum_alighted;
  @BuiltValueEnumConst(wireName: r'uncertain')
  static const ManifestLearnerDtoStateEnum uncertain =
      _$manifestLearnerDtoStateEnum_uncertain;

  static Serializer<ManifestLearnerDtoStateEnum> get serializer =>
      _$manifestLearnerDtoStateEnumSerializer;

  const ManifestLearnerDtoStateEnum._(String name) : super(name);

  static BuiltSet<ManifestLearnerDtoStateEnum> get values =>
      _$manifestLearnerDtoStateEnumValues;
  static ManifestLearnerDtoStateEnum valueOf(String name) =>
      _$manifestLearnerDtoStateEnumValueOf(name);
}
