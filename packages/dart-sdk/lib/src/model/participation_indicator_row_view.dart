//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/participation_indicator_completeness_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_indicator_row_view.g.dart';

/// ParticipationIndicatorRowView
///
/// Properties:
/// * [definitionId]
/// * [version]
/// * [value] - Raw count sum; null when no source has data (never zero)
/// * [status]
/// * [windowStart]
/// * [windowEnd]
/// * [completeness]
/// * [valueId]
/// * [studentId]
@BuiltValue()
abstract class ParticipationIndicatorRowView
    implements
        Built<
          ParticipationIndicatorRowView,
          ParticipationIndicatorRowViewBuilder
        > {
  @BuiltValueField(wireName: r'definitionId')
  String get definitionId;

  @BuiltValueField(wireName: r'version')
  int get version;

  /// Raw count sum; null when no source has data (never zero)
  @BuiltValueField(wireName: r'value')
  int? get value;

  @BuiltValueField(wireName: r'status')
  ParticipationIndicatorRowViewStatusEnum get status;
  // enum statusEnum {  COMPLETE,  PARTIAL,  NO_DATA,  };

  @BuiltValueField(wireName: r'windowStart')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'windowEnd')
  DateTime get windowEnd;

  @BuiltValueField(wireName: r'completeness')
  ParticipationIndicatorCompletenessView get completeness;

  @BuiltValueField(wireName: r'valueId')
  String get valueId;

  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  ParticipationIndicatorRowView._();

  factory ParticipationIndicatorRowView([
    void updates(ParticipationIndicatorRowViewBuilder b),
  ]) = _$ParticipationIndicatorRowView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationIndicatorRowViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationIndicatorRowView> get serializer =>
      _$ParticipationIndicatorRowViewSerializer();
}

class _$ParticipationIndicatorRowViewSerializer
    implements PrimitiveSerializer<ParticipationIndicatorRowView> {
  @override
  final Iterable<Type> types = const [
    ParticipationIndicatorRowView,
    _$ParticipationIndicatorRowView,
  ];

  @override
  final String wireName = r'ParticipationIndicatorRowView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationIndicatorRowView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'definitionId';
    yield serializers.serialize(
      object.definitionId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'value';
    yield object.value == null
        ? null
        : serializers.serialize(
            object.value,
            specifiedType: const FullType.nullable(int),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ParticipationIndicatorRowViewStatusEnum),
    );
    yield r'windowStart';
    yield serializers.serialize(
      object.windowStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'windowEnd';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(ParticipationIndicatorCompletenessView),
    );
    yield r'valueId';
    yield serializers.serialize(
      object.valueId,
      specifiedType: const FullType(String),
    );
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationIndicatorRowView object, {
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
    required ParticipationIndicatorRowViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'definitionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.definitionId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.value = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ParticipationIndicatorRowViewStatusEnum,
                    ),
                  )
                  as ParticipationIndicatorRowViewStatusEnum;
          result.status = valueDes;
          break;
        case r'windowStart':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowStart = valueDes;
          break;
        case r'windowEnd':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ParticipationIndicatorCompletenessView,
                    ),
                  )
                  as ParticipationIndicatorCompletenessView;
          result.completeness.replace(valueDes);
          break;
        case r'valueId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.valueId = valueDes;
          break;
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationIndicatorRowView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationIndicatorRowViewBuilder();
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

class ParticipationIndicatorRowViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const ParticipationIndicatorRowViewStatusEnum COMPLETE =
      _$participationIndicatorRowViewStatusEnum_COMPLETE;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const ParticipationIndicatorRowViewStatusEnum PARTIAL =
      _$participationIndicatorRowViewStatusEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'NO_DATA')
  static const ParticipationIndicatorRowViewStatusEnum NO_DATA =
      _$participationIndicatorRowViewStatusEnum_NO_DATA;

  static Serializer<ParticipationIndicatorRowViewStatusEnum> get serializer =>
      _$participationIndicatorRowViewStatusEnumSerializer;

  const ParticipationIndicatorRowViewStatusEnum._(String name) : super(name);

  static BuiltSet<ParticipationIndicatorRowViewStatusEnum> get values =>
      _$participationIndicatorRowViewStatusEnumValues;
  static ParticipationIndicatorRowViewStatusEnum valueOf(String name) =>
      _$participationIndicatorRowViewStatusEnumValueOf(name);
}
