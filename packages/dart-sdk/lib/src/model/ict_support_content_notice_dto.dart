//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_support_content_notice_dto.g.dart';

/// IctSupportContentNoticeDto
///
/// Properties:
/// * [code]
/// * [removed] - Classes of content removed (e.g. password, bearer_token, jwt, recovery_link). Never the removed value.
/// * [message]
@BuiltValue()
abstract class IctSupportContentNoticeDto
    implements
        Built<IctSupportContentNoticeDto, IctSupportContentNoticeDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  IctSupportContentNoticeDtoCodeEnum get code;
  // enum codeEnum {  ICT.CONTENT.REDACTED,  };

  /// Classes of content removed (e.g. password, bearer_token, jwt, recovery_link). Never the removed value.
  @BuiltValueField(wireName: r'removed')
  BuiltList<String> get removed;

  @BuiltValueField(wireName: r'message')
  String get message;

  IctSupportContentNoticeDto._();

  factory IctSupportContentNoticeDto([
    void updates(IctSupportContentNoticeDtoBuilder b),
  ]) = _$IctSupportContentNoticeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctSupportContentNoticeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctSupportContentNoticeDto> get serializer =>
      _$IctSupportContentNoticeDtoSerializer();
}

class _$IctSupportContentNoticeDtoSerializer
    implements PrimitiveSerializer<IctSupportContentNoticeDto> {
  @override
  final Iterable<Type> types = const [
    IctSupportContentNoticeDto,
    _$IctSupportContentNoticeDto,
  ];

  @override
  final String wireName = r'IctSupportContentNoticeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctSupportContentNoticeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(IctSupportContentNoticeDtoCodeEnum),
    );
    yield r'removed';
    yield serializers.serialize(
      object.removed,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctSupportContentNoticeDto object, {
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
    required IctSupportContentNoticeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IctSupportContentNoticeDtoCodeEnum,
                    ),
                  )
                  as IctSupportContentNoticeDtoCodeEnum;
          result.code = valueDes;
          break;
        case r'removed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.removed.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctSupportContentNoticeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctSupportContentNoticeDtoBuilder();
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

class IctSupportContentNoticeDtoCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ICT.CONTENT.REDACTED')
  static const IctSupportContentNoticeDtoCodeEnum
  iCTPeriodCONTENTPeriodREDACTED =
      _$ictSupportContentNoticeDtoCodeEnum_iCTPeriodCONTENTPeriodREDACTED;

  static Serializer<IctSupportContentNoticeDtoCodeEnum> get serializer =>
      _$ictSupportContentNoticeDtoCodeEnumSerializer;

  const IctSupportContentNoticeDtoCodeEnum._(String name) : super(name);

  static BuiltSet<IctSupportContentNoticeDtoCodeEnum> get values =>
      _$ictSupportContentNoticeDtoCodeEnumValues;
  static IctSupportContentNoticeDtoCodeEnum valueOf(String name) =>
      _$ictSupportContentNoticeDtoCodeEnumValueOf(name);
}
