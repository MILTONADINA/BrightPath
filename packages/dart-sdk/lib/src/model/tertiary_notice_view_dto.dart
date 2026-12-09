//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_notice_delivery_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_notice_view_dto.g.dart';

/// TertiaryNoticeViewDto
///
/// Properties:
/// * [id]
/// * [learnerId]
/// * [wordingKey]
/// * [locale]
/// * [state]
/// * [correctsId]
/// * [deliveries]
/// * [isAcademicDecision] - A notice is never an academic decision
@BuiltValue()
abstract class TertiaryNoticeViewDto
    implements Built<TertiaryNoticeViewDto, TertiaryNoticeViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'wording_key')
  String get wordingKey;

  @BuiltValueField(wireName: r'locale')
  String get locale;

  @BuiltValueField(wireName: r'state')
  TertiaryNoticeViewDtoStateEnum get state;
  // enum stateEnum {  ISSUED,  WITHDRAWN,  CORRECTED,  };

  @BuiltValueField(wireName: r'corrects_id')
  String? get correctsId;

  @BuiltValueField(wireName: r'deliveries')
  BuiltList<TertiaryNoticeDeliveryDto> get deliveries;

  /// A notice is never an academic decision
  @BuiltValueField(wireName: r'is_academic_decision')
  bool get isAcademicDecision;

  TertiaryNoticeViewDto._();

  factory TertiaryNoticeViewDto([
    void updates(TertiaryNoticeViewDtoBuilder b),
  ]) = _$TertiaryNoticeViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryNoticeViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryNoticeViewDto> get serializer =>
      _$TertiaryNoticeViewDtoSerializer();
}

class _$TertiaryNoticeViewDtoSerializer
    implements PrimitiveSerializer<TertiaryNoticeViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryNoticeViewDto,
    _$TertiaryNoticeViewDto,
  ];

  @override
  final String wireName = r'TertiaryNoticeViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryNoticeViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'wording_key';
    yield serializers.serialize(
      object.wordingKey,
      specifiedType: const FullType(String),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TertiaryNoticeViewDtoStateEnum),
    );
    yield r'corrects_id';
    yield object.correctsId == null
        ? null
        : serializers.serialize(
            object.correctsId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'deliveries';
    yield serializers.serialize(
      object.deliveries,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryNoticeDeliveryDto),
      ]),
    );
    yield r'is_academic_decision';
    yield serializers.serialize(
      object.isAcademicDecision,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryNoticeViewDto object, {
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
    required TertiaryNoticeViewDtoBuilder result,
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
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'wording_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.wordingKey = valueDes;
          break;
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.locale = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryNoticeViewDtoStateEnum,
                    ),
                  )
                  as TertiaryNoticeViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'corrects_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsId = valueDes;
          break;
        case r'deliveries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryNoticeDeliveryDto),
                    ]),
                  )
                  as BuiltList<TertiaryNoticeDeliveryDto>;
          result.deliveries.replace(valueDes);
          break;
        case r'is_academic_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isAcademicDecision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryNoticeViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryNoticeViewDtoBuilder();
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

class TertiaryNoticeViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ISSUED')
  static const TertiaryNoticeViewDtoStateEnum ISSUED =
      _$tertiaryNoticeViewDtoStateEnum_ISSUED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const TertiaryNoticeViewDtoStateEnum WITHDRAWN =
      _$tertiaryNoticeViewDtoStateEnum_WITHDRAWN;
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const TertiaryNoticeViewDtoStateEnum CORRECTED =
      _$tertiaryNoticeViewDtoStateEnum_CORRECTED;

  static Serializer<TertiaryNoticeViewDtoStateEnum> get serializer =>
      _$tertiaryNoticeViewDtoStateEnumSerializer;

  const TertiaryNoticeViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<TertiaryNoticeViewDtoStateEnum> get values =>
      _$tertiaryNoticeViewDtoStateEnumValues;
  static TertiaryNoticeViewDtoStateEnum valueOf(String name) =>
      _$tertiaryNoticeViewDtoStateEnumValueOf(name);
}
