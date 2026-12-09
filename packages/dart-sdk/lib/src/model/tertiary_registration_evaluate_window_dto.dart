//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_evaluate_window_dto.g.dart';

/// TertiaryRegistrationEvaluateWindowDto
///
/// Properties:
/// * [open]
/// * [source_]
/// * [periodKey]
/// * [periodVersion]
@BuiltValue()
abstract class TertiaryRegistrationEvaluateWindowDto
    implements
        Built<
          TertiaryRegistrationEvaluateWindowDto,
          TertiaryRegistrationEvaluateWindowDtoBuilder
        > {
  @BuiltValueField(wireName: r'open')
  bool get open;

  @BuiltValueField(wireName: r'source')
  TertiaryRegistrationEvaluateWindowDtoSource_Enum get source_;
  // enum source_Enum {  period_version,  semester,  };

  @BuiltValueField(wireName: r'period_key')
  String? get periodKey;

  @BuiltValueField(wireName: r'period_version')
  num? get periodVersion;

  TertiaryRegistrationEvaluateWindowDto._();

  factory TertiaryRegistrationEvaluateWindowDto([
    void updates(TertiaryRegistrationEvaluateWindowDtoBuilder b),
  ]) = _$TertiaryRegistrationEvaluateWindowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationEvaluateWindowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationEvaluateWindowDto> get serializer =>
      _$TertiaryRegistrationEvaluateWindowDtoSerializer();
}

class _$TertiaryRegistrationEvaluateWindowDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationEvaluateWindowDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationEvaluateWindowDto,
    _$TertiaryRegistrationEvaluateWindowDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationEvaluateWindowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationEvaluateWindowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'open';
    yield serializers.serialize(
      object.open,
      specifiedType: const FullType(bool),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(
        TertiaryRegistrationEvaluateWindowDtoSource_Enum,
      ),
    );
    yield r'period_key';
    yield object.periodKey == null
        ? null
        : serializers.serialize(
            object.periodKey,
            specifiedType: const FullType.nullable(String),
          );
    yield r'period_version';
    yield object.periodVersion == null
        ? null
        : serializers.serialize(
            object.periodVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationEvaluateWindowDto object, {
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
    required TertiaryRegistrationEvaluateWindowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'open':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.open = valueDes;
          break;
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationEvaluateWindowDtoSource_Enum,
                    ),
                  )
                  as TertiaryRegistrationEvaluateWindowDtoSource_Enum;
          result.source_ = valueDes;
          break;
        case r'period_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.periodKey = valueDes;
          break;
        case r'period_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.periodVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationEvaluateWindowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationEvaluateWindowDtoBuilder();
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

class TertiaryRegistrationEvaluateWindowDtoSource_Enum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'period_version')
  static const TertiaryRegistrationEvaluateWindowDtoSource_Enum periodVersion =
      _$tertiaryRegistrationEvaluateWindowDtoSourceEnum_periodVersion;
  @BuiltValueEnumConst(wireName: r'semester')
  static const TertiaryRegistrationEvaluateWindowDtoSource_Enum semester =
      _$tertiaryRegistrationEvaluateWindowDtoSourceEnum_semester;

  static Serializer<TertiaryRegistrationEvaluateWindowDtoSource_Enum>
  get serializer => _$tertiaryRegistrationEvaluateWindowDtoSourceEnumSerializer;

  const TertiaryRegistrationEvaluateWindowDtoSource_Enum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationEvaluateWindowDtoSource_Enum>
  get values => _$tertiaryRegistrationEvaluateWindowDtoSourceEnumValues;
  static TertiaryRegistrationEvaluateWindowDtoSource_Enum valueOf(
    String name,
  ) => _$tertiaryRegistrationEvaluateWindowDtoSourceEnumValueOf(name);
}
