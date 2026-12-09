//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_timeline_entry_dto.g.dart';

/// TenancyLifecycleTimelineEntryDto
///
/// Properties:
/// * [id]
/// * [source_]
/// * [subjectId]
/// * [transition]
/// * [occurredAt]
/// * [effectiveAt]
/// * [actorId]
/// * [reason]
@BuiltValue()
abstract class TenancyLifecycleTimelineEntryDto
    implements
        Built<
          TenancyLifecycleTimelineEntryDto,
          TenancyLifecycleTimelineEntryDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'source')
  TenancyLifecycleTimelineEntryDtoSource_Enum get source_;
  // enum source_Enum {  restriction,  suspension,  cancellation,  subscription_terms,  trial,  };

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'transition')
  String get transition;

  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  @BuiltValueField(wireName: r'effective_at')
  DateTime? get effectiveAt;

  @BuiltValueField(wireName: r'actor_id')
  String? get actorId;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  TenancyLifecycleTimelineEntryDto._();

  factory TenancyLifecycleTimelineEntryDto([
    void updates(TenancyLifecycleTimelineEntryDtoBuilder b),
  ]) = _$TenancyLifecycleTimelineEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleTimelineEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleTimelineEntryDto> get serializer =>
      _$TenancyLifecycleTimelineEntryDtoSerializer();
}

class _$TenancyLifecycleTimelineEntryDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleTimelineEntryDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleTimelineEntryDto,
    _$TenancyLifecycleTimelineEntryDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleTimelineEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleTimelineEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(
        TenancyLifecycleTimelineEntryDtoSource_Enum,
      ),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'transition';
    yield serializers.serialize(
      object.transition,
      specifiedType: const FullType(String),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveAt != null) {
      yield r'effective_at';
      yield serializers.serialize(
        object.effectiveAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.actorId != null) {
      yield r'actor_id';
      yield serializers.serialize(
        object.actorId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleTimelineEntryDto object, {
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
    required TenancyLifecycleTimelineEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleTimelineEntryDtoSource_Enum,
                    ),
                  )
                  as TenancyLifecycleTimelineEntryDtoSource_Enum;
          result.source_ = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'transition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transition = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.occurredAt = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.effectiveAt = valueDes;
          break;
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.actorId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleTimelineEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleTimelineEntryDtoBuilder();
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

class TenancyLifecycleTimelineEntryDtoSource_Enum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'restriction')
  static const TenancyLifecycleTimelineEntryDtoSource_Enum restriction =
      _$tenancyLifecycleTimelineEntryDtoSourceEnum_restriction;
  @BuiltValueEnumConst(wireName: r'suspension')
  static const TenancyLifecycleTimelineEntryDtoSource_Enum suspension =
      _$tenancyLifecycleTimelineEntryDtoSourceEnum_suspension;
  @BuiltValueEnumConst(wireName: r'cancellation')
  static const TenancyLifecycleTimelineEntryDtoSource_Enum cancellation =
      _$tenancyLifecycleTimelineEntryDtoSourceEnum_cancellation;
  @BuiltValueEnumConst(wireName: r'subscription_terms')
  static const TenancyLifecycleTimelineEntryDtoSource_Enum subscriptionTerms =
      _$tenancyLifecycleTimelineEntryDtoSourceEnum_subscriptionTerms;
  @BuiltValueEnumConst(wireName: r'trial')
  static const TenancyLifecycleTimelineEntryDtoSource_Enum trial =
      _$tenancyLifecycleTimelineEntryDtoSourceEnum_trial;

  static Serializer<TenancyLifecycleTimelineEntryDtoSource_Enum>
  get serializer => _$tenancyLifecycleTimelineEntryDtoSourceEnumSerializer;

  const TenancyLifecycleTimelineEntryDtoSource_Enum._(String name)
    : super(name);

  static BuiltSet<TenancyLifecycleTimelineEntryDtoSource_Enum> get values =>
      _$tenancyLifecycleTimelineEntryDtoSourceEnumValues;
  static TenancyLifecycleTimelineEntryDtoSource_Enum valueOf(String name) =>
      _$tenancyLifecycleTimelineEntryDtoSourceEnumValueOf(name);
}
