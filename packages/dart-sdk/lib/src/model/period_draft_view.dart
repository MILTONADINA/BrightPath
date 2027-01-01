//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/create_academic_period_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'period_draft_view.g.dart';

/// PeriodDraftView
///
/// Properties:
/// * [intentId]
/// * [periodKey]
/// * [createdAt]
/// * [payload]
@BuiltValue()
abstract class PeriodDraftView
    implements Built<PeriodDraftView, PeriodDraftViewBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'period_key')
  String get periodKey;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  @BuiltValueField(wireName: r'payload')
  CreateAcademicPeriodVersionDto get payload;

  PeriodDraftView._();

  factory PeriodDraftView([void updates(PeriodDraftViewBuilder b)]) =
      _$PeriodDraftView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PeriodDraftViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PeriodDraftView> get serializer =>
      _$PeriodDraftViewSerializer();
}

class _$PeriodDraftViewSerializer
    implements PrimitiveSerializer<PeriodDraftView> {
  @override
  final Iterable<Type> types = const [PeriodDraftView, _$PeriodDraftView];

  @override
  final String wireName = r'PeriodDraftView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PeriodDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'period_key';
    yield serializers.serialize(
      object.periodKey,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
    yield r'payload';
    yield serializers.serialize(
      object.payload,
      specifiedType: const FullType(CreateAcademicPeriodVersionDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PeriodDraftView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PeriodDraftViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'period_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.periodKey = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.createdAt = valueDes;
          break;
        case r'payload':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreateAcademicPeriodVersionDto),
          ) as CreateAcademicPeriodVersionDto;
          result.payload.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PeriodDraftView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PeriodDraftViewBuilder();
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
