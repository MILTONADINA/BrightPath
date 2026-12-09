//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_reissue_report_card_dto.g.dart';

/// RecordBoundariesReissueReportCardDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same reissue
/// * [reason] - Why the report card is reissued
/// * [locale]
/// * [fields]
@BuiltValue()
abstract class RecordBoundariesReissueReportCardDto
    implements
        Built<
          RecordBoundariesReissueReportCardDto,
          RecordBoundariesReissueReportCardDtoBuilder
        > {
  /// Client intent; a replay returns the same reissue
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Why the report card is reissued
  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'locale')
  RecordBoundariesReissueReportCardDtoLocaleEnum get locale;
  // enum localeEnum {  en,  };

  @BuiltValueField(wireName: r'fields')
  BuiltList<String>? get fields;

  RecordBoundariesReissueReportCardDto._();

  factory RecordBoundariesReissueReportCardDto([
    void updates(RecordBoundariesReissueReportCardDtoBuilder b),
  ]) = _$RecordBoundariesReissueReportCardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesReissueReportCardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesReissueReportCardDto> get serializer =>
      _$RecordBoundariesReissueReportCardDtoSerializer();
}

class _$RecordBoundariesReissueReportCardDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesReissueReportCardDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesReissueReportCardDto,
    _$RecordBoundariesReissueReportCardDto,
  ];

  @override
  final String wireName = r'RecordBoundariesReissueReportCardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesReissueReportCardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'locale';
    yield serializers.serialize(
      object.locale,
      specifiedType: const FullType(
        RecordBoundariesReissueReportCardDtoLocaleEnum,
      ),
    );
    if (object.fields != null) {
      yield r'fields';
      yield serializers.serialize(
        object.fields,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesReissueReportCardDto object, {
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
    required RecordBoundariesReissueReportCardDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'locale':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesReissueReportCardDtoLocaleEnum,
                    ),
                  )
                  as RecordBoundariesReissueReportCardDtoLocaleEnum;
          result.locale = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesReissueReportCardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesReissueReportCardDtoBuilder();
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

class RecordBoundariesReissueReportCardDtoLocaleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'en')
  static const RecordBoundariesReissueReportCardDtoLocaleEnum en =
      _$recordBoundariesReissueReportCardDtoLocaleEnum_en;

  static Serializer<RecordBoundariesReissueReportCardDtoLocaleEnum>
  get serializer => _$recordBoundariesReissueReportCardDtoLocaleEnumSerializer;

  const RecordBoundariesReissueReportCardDtoLocaleEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesReissueReportCardDtoLocaleEnum> get values =>
      _$recordBoundariesReissueReportCardDtoLocaleEnumValues;
  static RecordBoundariesReissueReportCardDtoLocaleEnum valueOf(String name) =>
      _$recordBoundariesReissueReportCardDtoLocaleEnumValueOf(name);
}
