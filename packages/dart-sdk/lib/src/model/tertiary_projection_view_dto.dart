//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_projection_view_dto.g.dart';

/// TertiaryProjectionViewDto
///
/// Properties:
/// * [learnerId]
/// * [cohortId]
/// * [statusCounts]
/// * [denominator]
/// * [isComplete]
/// * [projectionVersion] - Changes whenever a commit or correction in scope changes
/// * [signal] - Never an eligibility verdict
@BuiltValue()
abstract class TertiaryProjectionViewDto
    implements
        Built<TertiaryProjectionViewDto, TertiaryProjectionViewDtoBuilder> {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'status_counts')
  BuiltMap<String, int> get statusCounts;

  @BuiltValueField(wireName: r'denominator')
  num get denominator;

  @BuiltValueField(wireName: r'is_complete')
  bool get isComplete;

  /// Changes whenever a commit or correction in scope changes
  @BuiltValueField(wireName: r'projection_version')
  String get projectionVersion;

  /// Never an eligibility verdict
  @BuiltValueField(wireName: r'signal')
  TertiaryProjectionViewDtoSignalEnum? get signal;
  // enum signalEnum {  policy_missing,  };

  TertiaryProjectionViewDto._();

  factory TertiaryProjectionViewDto([
    void updates(TertiaryProjectionViewDtoBuilder b),
  ]) = _$TertiaryProjectionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryProjectionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProjectionViewDto> get serializer =>
      _$TertiaryProjectionViewDtoSerializer();
}

class _$TertiaryProjectionViewDtoSerializer
    implements PrimitiveSerializer<TertiaryProjectionViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryProjectionViewDto,
    _$TertiaryProjectionViewDto,
  ];

  @override
  final String wireName = r'TertiaryProjectionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProjectionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'status_counts';
    yield serializers.serialize(
      object.statusCounts,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(int),
      ]),
    );
    yield r'denominator';
    yield serializers.serialize(
      object.denominator,
      specifiedType: const FullType(num),
    );
    yield r'is_complete';
    yield serializers.serialize(
      object.isComplete,
      specifiedType: const FullType(bool),
    );
    yield r'projection_version';
    yield serializers.serialize(
      object.projectionVersion,
      specifiedType: const FullType(String),
    );
    yield r'signal';
    yield object.signal == null
        ? null
        : serializers.serialize(
            object.signal,
            specifiedType: const FullType.nullable(
              TertiaryProjectionViewDtoSignalEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryProjectionViewDto object, {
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
    required TertiaryProjectionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'status_counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(int),
                    ]),
                  )
                  as BuiltMap<String, int>;
          result.statusCounts.replace(valueDes);
          break;
        case r'denominator':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.denominator = valueDes;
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
        case r'projection_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectionVersion = valueDes;
          break;
        case r'signal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryProjectionViewDtoSignalEnum,
                    ),
                  )
                  as TertiaryProjectionViewDtoSignalEnum?;
          if (valueDes == null) continue;
          result.signal = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryProjectionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryProjectionViewDtoBuilder();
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

class TertiaryProjectionViewDtoSignalEnum extends EnumClass {
  /// Never an eligibility verdict
  @BuiltValueEnumConst(wireName: r'policy_missing')
  static const TertiaryProjectionViewDtoSignalEnum policyMissing =
      _$tertiaryProjectionViewDtoSignalEnum_policyMissing;

  static Serializer<TertiaryProjectionViewDtoSignalEnum> get serializer =>
      _$tertiaryProjectionViewDtoSignalEnumSerializer;

  const TertiaryProjectionViewDtoSignalEnum._(String name) : super(name);

  static BuiltSet<TertiaryProjectionViewDtoSignalEnum> get values =>
      _$tertiaryProjectionViewDtoSignalEnumValues;
  static TertiaryProjectionViewDtoSignalEnum valueOf(String name) =>
      _$tertiaryProjectionViewDtoSignalEnumValueOf(name);
}
