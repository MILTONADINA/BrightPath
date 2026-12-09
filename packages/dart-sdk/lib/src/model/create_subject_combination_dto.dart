//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_subject_combination_dto.g.dart';

/// CreateSubjectCombinationDto
///
/// Properties:
/// * [combinationCode] - Combination code
/// * [combinationName] - Combination name
/// * [stream] - Stream identifier
/// * [subjects] - List of subject identifiers
/// * [requirements] - Requirements for the combination
/// * [careerPaths] - Career paths associated with this combination
/// * [maxCapacity] - Maximum capacity
@BuiltValue()
abstract class CreateSubjectCombinationDto
    implements
        Built<CreateSubjectCombinationDto, CreateSubjectCombinationDtoBuilder> {
  /// Combination code
  @BuiltValueField(wireName: r'combination_code')
  String get combinationCode;

  /// Combination name
  @BuiltValueField(wireName: r'combination_name')
  String get combinationName;

  /// Stream identifier
  @BuiltValueField(wireName: r'stream')
  String? get stream;

  /// List of subject identifiers
  @BuiltValueField(wireName: r'subjects')
  BuiltList<String> get subjects;

  /// Requirements for the combination
  @BuiltValueField(wireName: r'requirements')
  String? get requirements;

  /// Career paths associated with this combination
  @BuiltValueField(wireName: r'career_paths')
  String? get careerPaths;

  /// Maximum capacity
  @BuiltValueField(wireName: r'max_capacity')
  num? get maxCapacity;

  CreateSubjectCombinationDto._();

  factory CreateSubjectCombinationDto([
    void updates(CreateSubjectCombinationDtoBuilder b),
  ]) = _$CreateSubjectCombinationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSubjectCombinationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSubjectCombinationDto> get serializer =>
      _$CreateSubjectCombinationDtoSerializer();
}

class _$CreateSubjectCombinationDtoSerializer
    implements PrimitiveSerializer<CreateSubjectCombinationDto> {
  @override
  final Iterable<Type> types = const [
    CreateSubjectCombinationDto,
    _$CreateSubjectCombinationDto,
  ];

  @override
  final String wireName = r'CreateSubjectCombinationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSubjectCombinationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'combination_code';
    yield serializers.serialize(
      object.combinationCode,
      specifiedType: const FullType(String),
    );
    yield r'combination_name';
    yield serializers.serialize(
      object.combinationName,
      specifiedType: const FullType(String),
    );
    if (object.stream != null) {
      yield r'stream';
      yield serializers.serialize(
        object.stream,
        specifiedType: const FullType(String),
      );
    }
    yield r'subjects';
    yield serializers.serialize(
      object.subjects,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.requirements != null) {
      yield r'requirements';
      yield serializers.serialize(
        object.requirements,
        specifiedType: const FullType(String),
      );
    }
    if (object.careerPaths != null) {
      yield r'career_paths';
      yield serializers.serialize(
        object.careerPaths,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxCapacity != null) {
      yield r'max_capacity';
      yield serializers.serialize(
        object.maxCapacity,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSubjectCombinationDto object, {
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
    required CreateSubjectCombinationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'combination_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.combinationCode = valueDes;
          break;
        case r'combination_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.combinationName = valueDes;
          break;
        case r'stream':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stream = valueDes;
          break;
        case r'subjects':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.subjects.replace(valueDes);
          break;
        case r'requirements':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requirements = valueDes;
          break;
        case r'career_paths':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.careerPaths = valueDes;
          break;
        case r'max_capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxCapacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSubjectCombinationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSubjectCombinationDtoBuilder();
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
