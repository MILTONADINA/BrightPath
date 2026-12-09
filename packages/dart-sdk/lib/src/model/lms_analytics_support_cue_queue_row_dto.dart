//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_analytics_support_cue_queue_row_dto.g.dart';

/// LmsAnalyticsSupportCueQueueRowDto
///
/// Properties:
/// * [cueId]
/// * [state]
/// * [reasonCodes] - Explainable reason codes
/// * [sources] - Sources the cue used
/// * [missingSources] - Sources that were missing when the cue was suggested
/// * [limits] - Limits statement shown to the reviewer
@BuiltValue()
abstract class LmsAnalyticsSupportCueQueueRowDto
    implements
        Built<
          LmsAnalyticsSupportCueQueueRowDto,
          LmsAnalyticsSupportCueQueueRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'cueId')
  String get cueId;

  @BuiltValueField(wireName: r'state')
  LmsAnalyticsSupportCueQueueRowDtoStateEnum get state;
  // enum stateEnum {  SUGGESTED,  UNDER_REVIEW,  };

  /// Explainable reason codes
  @BuiltValueField(wireName: r'reasonCodes')
  BuiltList<String> get reasonCodes;

  /// Sources the cue used
  @BuiltValueField(wireName: r'sources')
  BuiltList<String> get sources;

  /// Sources that were missing when the cue was suggested
  @BuiltValueField(wireName: r'missingSources')
  BuiltList<String> get missingSources;

  /// Limits statement shown to the reviewer
  @BuiltValueField(wireName: r'limits')
  String get limits;

  LmsAnalyticsSupportCueQueueRowDto._();

  factory LmsAnalyticsSupportCueQueueRowDto([
    void updates(LmsAnalyticsSupportCueQueueRowDtoBuilder b),
  ]) = _$LmsAnalyticsSupportCueQueueRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAnalyticsSupportCueQueueRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAnalyticsSupportCueQueueRowDto> get serializer =>
      _$LmsAnalyticsSupportCueQueueRowDtoSerializer();
}

class _$LmsAnalyticsSupportCueQueueRowDtoSerializer
    implements PrimitiveSerializer<LmsAnalyticsSupportCueQueueRowDto> {
  @override
  final Iterable<Type> types = const [
    LmsAnalyticsSupportCueQueueRowDto,
    _$LmsAnalyticsSupportCueQueueRowDto,
  ];

  @override
  final String wireName = r'LmsAnalyticsSupportCueQueueRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAnalyticsSupportCueQueueRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cueId';
    yield serializers.serialize(
      object.cueId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsAnalyticsSupportCueQueueRowDtoStateEnum),
    );
    yield r'reasonCodes';
    yield serializers.serialize(
      object.reasonCodes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'sources';
    yield serializers.serialize(
      object.sources,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'missingSources';
    yield serializers.serialize(
      object.missingSources,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'limits';
    yield serializers.serialize(
      object.limits,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAnalyticsSupportCueQueueRowDto object, {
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
    required LmsAnalyticsSupportCueQueueRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cueId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cueId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAnalyticsSupportCueQueueRowDtoStateEnum,
                    ),
                  )
                  as LmsAnalyticsSupportCueQueueRowDtoStateEnum;
          result.state = valueDes;
          break;
        case r'reasonCodes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.reasonCodes.replace(valueDes);
          break;
        case r'sources':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.sources.replace(valueDes);
          break;
        case r'missingSources':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missingSources.replace(valueDes);
          break;
        case r'limits':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.limits = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAnalyticsSupportCueQueueRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAnalyticsSupportCueQueueRowDtoBuilder();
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

class LmsAnalyticsSupportCueQueueRowDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUGGESTED')
  static const LmsAnalyticsSupportCueQueueRowDtoStateEnum SUGGESTED =
      _$lmsAnalyticsSupportCueQueueRowDtoStateEnum_SUGGESTED;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const LmsAnalyticsSupportCueQueueRowDtoStateEnum UNDER_REVIEW =
      _$lmsAnalyticsSupportCueQueueRowDtoStateEnum_UNDER_REVIEW;

  static Serializer<LmsAnalyticsSupportCueQueueRowDtoStateEnum>
  get serializer => _$lmsAnalyticsSupportCueQueueRowDtoStateEnumSerializer;

  const LmsAnalyticsSupportCueQueueRowDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsAnalyticsSupportCueQueueRowDtoStateEnum> get values =>
      _$lmsAnalyticsSupportCueQueueRowDtoStateEnumValues;
  static LmsAnalyticsSupportCueQueueRowDtoStateEnum valueOf(String name) =>
      _$lmsAnalyticsSupportCueQueueRowDtoStateEnumValueOf(name);
}
