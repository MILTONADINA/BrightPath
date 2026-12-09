//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:brightpath_api/src/model/manifest_learner_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/manifest_counts_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'manifest_response_dto.g.dart';

/// ManifestResponseDto
///
/// Properties:
/// * [tripId]
/// * [tripDate]
/// * [learners]
/// * [counts]
/// * [progressText]
/// * [physicalHeadcountRequired] - Always true: the physical headcount remains
/// * [headcountPrompt]
/// * [overCapacity] - More learners assigned than the vehicle capacity
@BuiltValue()
abstract class ManifestResponseDto
    implements Built<ManifestResponseDto, ManifestResponseDtoBuilder> {
  @BuiltValueField(wireName: r'tripId')
  String get tripId;

  @BuiltValueField(wireName: r'tripDate')
  Date get tripDate;

  @BuiltValueField(wireName: r'learners')
  BuiltList<ManifestLearnerDto> get learners;

  @BuiltValueField(wireName: r'counts')
  ManifestCountsDto get counts;

  @BuiltValueField(wireName: r'progressText')
  String get progressText;

  /// Always true: the physical headcount remains
  @BuiltValueField(wireName: r'physicalHeadcountRequired')
  bool get physicalHeadcountRequired;

  @BuiltValueField(wireName: r'headcountPrompt')
  String get headcountPrompt;

  /// More learners assigned than the vehicle capacity
  @BuiltValueField(wireName: r'overCapacity')
  bool get overCapacity;

  ManifestResponseDto._();

  factory ManifestResponseDto([void updates(ManifestResponseDtoBuilder b)]) =
      _$ManifestResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ManifestResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ManifestResponseDto> get serializer =>
      _$ManifestResponseDtoSerializer();
}

class _$ManifestResponseDtoSerializer
    implements PrimitiveSerializer<ManifestResponseDto> {
  @override
  final Iterable<Type> types = const [
    ManifestResponseDto,
    _$ManifestResponseDto,
  ];

  @override
  final String wireName = r'ManifestResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ManifestResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tripId';
    yield serializers.serialize(
      object.tripId,
      specifiedType: const FullType(String),
    );
    yield r'tripDate';
    yield serializers.serialize(
      object.tripDate,
      specifiedType: const FullType(Date),
    );
    yield r'learners';
    yield serializers.serialize(
      object.learners,
      specifiedType: const FullType(BuiltList, [FullType(ManifestLearnerDto)]),
    );
    yield r'counts';
    yield serializers.serialize(
      object.counts,
      specifiedType: const FullType(ManifestCountsDto),
    );
    yield r'progressText';
    yield serializers.serialize(
      object.progressText,
      specifiedType: const FullType(String),
    );
    yield r'physicalHeadcountRequired';
    yield serializers.serialize(
      object.physicalHeadcountRequired,
      specifiedType: const FullType(bool),
    );
    yield r'headcountPrompt';
    yield serializers.serialize(
      object.headcountPrompt,
      specifiedType: const FullType(String),
    );
    yield r'overCapacity';
    yield serializers.serialize(
      object.overCapacity,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ManifestResponseDto object, {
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
    required ManifestResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tripId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tripId = valueDes;
          break;
        case r'tripDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.tripDate = valueDes;
          break;
        case r'learners':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ManifestLearnerDto),
                    ]),
                  )
                  as BuiltList<ManifestLearnerDto>;
          result.learners.replace(valueDes);
          break;
        case r'counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ManifestCountsDto),
                  )
                  as ManifestCountsDto;
          result.counts.replace(valueDes);
          break;
        case r'progressText':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.progressText = valueDes;
          break;
        case r'physicalHeadcountRequired':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.physicalHeadcountRequired = valueDes;
          break;
        case r'headcountPrompt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.headcountPrompt = valueDes;
          break;
        case r'overCapacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.overCapacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ManifestResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ManifestResponseDtoBuilder();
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
