//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/pending_evidence_submission_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'pending_evidence_submission_page_view.g.dart';

/// PendingEvidenceSubmissionPageView
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class PendingEvidenceSubmissionPageView
    implements
        Built<PendingEvidenceSubmissionPageView,
            PendingEvidenceSubmissionPageViewBuilder> {
  @BuiltValueField(wireName: r'pagination')
  PendingEvidenceSubmissionPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<PendingEvidenceSubmissionView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  PendingEvidenceSubmissionPageView._();

  factory PendingEvidenceSubmissionPageView(
          [void updates(PendingEvidenceSubmissionPageViewBuilder b)]) =
      _$PendingEvidenceSubmissionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PendingEvidenceSubmissionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PendingEvidenceSubmissionPageView> get serializer =>
      _$PendingEvidenceSubmissionPageViewSerializer();
}

class _$PendingEvidenceSubmissionPageViewSerializer
    implements PrimitiveSerializer<PendingEvidenceSubmissionPageView> {
  @override
  final Iterable<Type> types = const [
    PendingEvidenceSubmissionPageView,
    _$PendingEvidenceSubmissionPageView
  ];

  @override
  final String wireName = r'PendingEvidenceSubmissionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PendingEvidenceSubmissionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(PendingEvidenceSubmissionPageViewPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(PendingEvidenceSubmissionView)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PendingEvidenceSubmissionPageView object, {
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
    required PendingEvidenceSubmissionPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(PendingEvidenceSubmissionPageViewPaginationEnum),
          ) as PendingEvidenceSubmissionPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(PendingEvidenceSubmissionView)]),
          ) as BuiltList<PendingEvidenceSubmissionView>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PendingEvidenceSubmissionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PendingEvidenceSubmissionPageViewBuilder();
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

class PendingEvidenceSubmissionPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PendingEvidenceSubmissionPageViewPaginationEnum LIVE_KEYSET =
      _$pendingEvidenceSubmissionPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<PendingEvidenceSubmissionPageViewPaginationEnum>
      get serializer =>
          _$pendingEvidenceSubmissionPageViewPaginationEnumSerializer;

  const PendingEvidenceSubmissionPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<PendingEvidenceSubmissionPageViewPaginationEnum> get values =>
      _$pendingEvidenceSubmissionPageViewPaginationEnumValues;
  static PendingEvidenceSubmissionPageViewPaginationEnum valueOf(String name) =>
      _$pendingEvidenceSubmissionPageViewPaginationEnumValueOf(name);
}
