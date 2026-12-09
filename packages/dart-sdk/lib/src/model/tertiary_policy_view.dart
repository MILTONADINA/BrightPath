//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_policy_view.g.dart';

/// TertiaryPolicyView
///
/// Properties:
/// * [id]
/// * [policyKind]
/// * [versionNo]
/// * [status]
/// * [body]
/// * [replayed]
@BuiltValue()
abstract class TertiaryPolicyView
    implements Built<TertiaryPolicyView, TertiaryPolicyViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'policy_kind')
  TertiaryPolicyViewPolicyKindEnum get policyKind;
  // enum policyKindEnum {  qualification,  programme,  grading,  award,  fee,  accommodation,  examination,  waitlist,  standing,  deferral,  clearance,  admission_number_format,  alumni_invitation,  };

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'status')
  TertiaryPolicyViewStatusEnum get status;
  // enum statusEnum {  published,  superseded,  };

  @BuiltValueField(wireName: r'body')
  BuiltMap<String, JsonObject?> get body;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryPolicyView._();

  factory TertiaryPolicyView([void updates(TertiaryPolicyViewBuilder b)]) =
      _$TertiaryPolicyView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryPolicyViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryPolicyView> get serializer =>
      _$TertiaryPolicyViewSerializer();
}

class _$TertiaryPolicyViewSerializer
    implements PrimitiveSerializer<TertiaryPolicyView> {
  @override
  final Iterable<Type> types = const [TertiaryPolicyView, _$TertiaryPolicyView];

  @override
  final String wireName = r'TertiaryPolicyView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryPolicyView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'policy_kind';
    yield serializers.serialize(
      object.policyKind,
      specifiedType: const FullType(TertiaryPolicyViewPolicyKindEnum),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TertiaryPolicyViewStatusEnum),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryPolicyView object, {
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
    required TertiaryPolicyViewBuilder result,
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
        case r'policy_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryPolicyViewPolicyKindEnum,
                    ),
                  )
                  as TertiaryPolicyViewPolicyKindEnum;
          result.policyKind = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TertiaryPolicyViewStatusEnum),
                  )
                  as TertiaryPolicyViewStatusEnum;
          result.status = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.body.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryPolicyView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryPolicyViewBuilder();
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

class TertiaryPolicyViewPolicyKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'qualification')
  static const TertiaryPolicyViewPolicyKindEnum qualification =
      _$tertiaryPolicyViewPolicyKindEnum_qualification;
  @BuiltValueEnumConst(wireName: r'programme')
  static const TertiaryPolicyViewPolicyKindEnum programme =
      _$tertiaryPolicyViewPolicyKindEnum_programme;
  @BuiltValueEnumConst(wireName: r'grading')
  static const TertiaryPolicyViewPolicyKindEnum grading =
      _$tertiaryPolicyViewPolicyKindEnum_grading;
  @BuiltValueEnumConst(wireName: r'award')
  static const TertiaryPolicyViewPolicyKindEnum award =
      _$tertiaryPolicyViewPolicyKindEnum_award;
  @BuiltValueEnumConst(wireName: r'fee')
  static const TertiaryPolicyViewPolicyKindEnum fee =
      _$tertiaryPolicyViewPolicyKindEnum_fee;
  @BuiltValueEnumConst(wireName: r'accommodation')
  static const TertiaryPolicyViewPolicyKindEnum accommodation =
      _$tertiaryPolicyViewPolicyKindEnum_accommodation;
  @BuiltValueEnumConst(wireName: r'examination')
  static const TertiaryPolicyViewPolicyKindEnum examination =
      _$tertiaryPolicyViewPolicyKindEnum_examination;
  @BuiltValueEnumConst(wireName: r'waitlist')
  static const TertiaryPolicyViewPolicyKindEnum waitlist =
      _$tertiaryPolicyViewPolicyKindEnum_waitlist;
  @BuiltValueEnumConst(wireName: r'standing')
  static const TertiaryPolicyViewPolicyKindEnum standing =
      _$tertiaryPolicyViewPolicyKindEnum_standing;
  @BuiltValueEnumConst(wireName: r'deferral')
  static const TertiaryPolicyViewPolicyKindEnum deferral =
      _$tertiaryPolicyViewPolicyKindEnum_deferral;
  @BuiltValueEnumConst(wireName: r'clearance')
  static const TertiaryPolicyViewPolicyKindEnum clearance =
      _$tertiaryPolicyViewPolicyKindEnum_clearance;
  @BuiltValueEnumConst(wireName: r'admission_number_format')
  static const TertiaryPolicyViewPolicyKindEnum admissionNumberFormat =
      _$tertiaryPolicyViewPolicyKindEnum_admissionNumberFormat;
  @BuiltValueEnumConst(wireName: r'alumni_invitation')
  static const TertiaryPolicyViewPolicyKindEnum alumniInvitation =
      _$tertiaryPolicyViewPolicyKindEnum_alumniInvitation;

  static Serializer<TertiaryPolicyViewPolicyKindEnum> get serializer =>
      _$tertiaryPolicyViewPolicyKindEnumSerializer;

  const TertiaryPolicyViewPolicyKindEnum._(String name) : super(name);

  static BuiltSet<TertiaryPolicyViewPolicyKindEnum> get values =>
      _$tertiaryPolicyViewPolicyKindEnumValues;
  static TertiaryPolicyViewPolicyKindEnum valueOf(String name) =>
      _$tertiaryPolicyViewPolicyKindEnumValueOf(name);
}

class TertiaryPolicyViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const TertiaryPolicyViewStatusEnum published =
      _$tertiaryPolicyViewStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TertiaryPolicyViewStatusEnum superseded =
      _$tertiaryPolicyViewStatusEnum_superseded;

  static Serializer<TertiaryPolicyViewStatusEnum> get serializer =>
      _$tertiaryPolicyViewStatusEnumSerializer;

  const TertiaryPolicyViewStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryPolicyViewStatusEnum> get values =>
      _$tertiaryPolicyViewStatusEnumValues;
  static TertiaryPolicyViewStatusEnum valueOf(String name) =>
      _$tertiaryPolicyViewStatusEnumValueOf(name);
}
