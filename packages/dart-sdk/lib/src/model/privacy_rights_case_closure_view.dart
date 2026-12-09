//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_closure_copy_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_rights_case_closure_view.g.dart';

/// PrivacyRightsCaseClosureView
///
/// Properties:
/// * [caseId]
/// * [status]
/// * [closedAt]
/// * [copies]
@BuiltValue()
abstract class PrivacyRightsCaseClosureView
    implements
        Built<
          PrivacyRightsCaseClosureView,
          PrivacyRightsCaseClosureViewBuilder
        > {
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'status')
  PrivacyRightsCaseClosureViewStatusEnum get status;
  // enum statusEnum {  CLOSED,  };

  @BuiltValueField(wireName: r'closed_at')
  DateTime get closedAt;

  @BuiltValueField(wireName: r'copies')
  BuiltList<PrivacyClosureCopyView> get copies;

  PrivacyRightsCaseClosureView._();

  factory PrivacyRightsCaseClosureView([
    void updates(PrivacyRightsCaseClosureViewBuilder b),
  ]) = _$PrivacyRightsCaseClosureView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRightsCaseClosureViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRightsCaseClosureView> get serializer =>
      _$PrivacyRightsCaseClosureViewSerializer();
}

class _$PrivacyRightsCaseClosureViewSerializer
    implements PrimitiveSerializer<PrivacyRightsCaseClosureView> {
  @override
  final Iterable<Type> types = const [
    PrivacyRightsCaseClosureView,
    _$PrivacyRightsCaseClosureView,
  ];

  @override
  final String wireName = r'PrivacyRightsCaseClosureView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRightsCaseClosureView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PrivacyRightsCaseClosureViewStatusEnum),
    );
    yield r'closed_at';
    yield serializers.serialize(
      object.closedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'copies';
    yield serializers.serialize(
      object.copies,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyClosureCopyView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRightsCaseClosureView object, {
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
    required PrivacyRightsCaseClosureViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRightsCaseClosureViewStatusEnum,
                    ),
                  )
                  as PrivacyRightsCaseClosureViewStatusEnum;
          result.status = valueDes;
          break;
        case r'closed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.closedAt = valueDes;
          break;
        case r'copies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyClosureCopyView),
                    ]),
                  )
                  as BuiltList<PrivacyClosureCopyView>;
          result.copies.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRightsCaseClosureView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRightsCaseClosureViewBuilder();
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

class PrivacyRightsCaseClosureViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const PrivacyRightsCaseClosureViewStatusEnum CLOSED =
      _$privacyRightsCaseClosureViewStatusEnum_CLOSED;

  static Serializer<PrivacyRightsCaseClosureViewStatusEnum> get serializer =>
      _$privacyRightsCaseClosureViewStatusEnumSerializer;

  const PrivacyRightsCaseClosureViewStatusEnum._(String name) : super(name);

  static BuiltSet<PrivacyRightsCaseClosureViewStatusEnum> get values =>
      _$privacyRightsCaseClosureViewStatusEnumValues;
  static PrivacyRightsCaseClosureViewStatusEnum valueOf(String name) =>
      _$privacyRightsCaseClosureViewStatusEnumValueOf(name);
}
